import { logger } from '@pollium/readable/app/logger';
import { EntityManager, LessThanOrEqual } from 'typeorm';
import Job from '../models/Job';
import { JobStatus, JobType } from '@quantum/contracts/modules/deployment/domain';
import { JobLane, LANES, typesOf } from './JobLanes';
import { MemoryGauge, hostMemory } from './HostMemory';

export type JobHandler = (job: Job) => Promise<void>;
export type JobHandlerMap = Partial<Record<JobType, JobHandler>>;

export interface JobRunnerOptions{
    nodeId?: string;
    workerId?: string;
    leaseMs?: number;
    pollIntervalMs?: number;
    slots?: Partial<Record<JobLane, number>>;
    minFreeMemoryMb?: number;
    memory?: MemoryGauge;
}

const MAX_PROCESSED_PER_PASS = 10000;
const HEAVY_SLOTS = 2;
const LIGHT_SLOTS = 4;
const MIN_FREE_MEMORY_MB = 1536;

const fromEnv = (name: string, fallback: number): number => {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value >= 0 ? value : fallback;
};

export default class JobRunner{
    readonly nodeId: string;
    readonly workerId: string;
    readonly leaseMs: number;
    readonly pollIntervalMs: number;
    readonly slots: Record<JobLane, number>;
    readonly minFreeMemoryMb: number;

    #running = false;
    #stopped = false;
    #timer: NodeJS.Timeout | null = null;
    #memory: MemoryGauge;
    #settled = 0;
    #inFlight: Record<JobLane, Set<Promise<void>>> = {
        [JobLane.Heavy]: new Set(),
        [JobLane.Light]: new Set()
    };

    constructor(private handlers: JobHandlerMap, options: JobRunnerOptions = {}){
        this.nodeId = options.nodeId ?? process.env.NODE_ID ?? 'local';
        this.workerId = options.workerId ?? `${this.nodeId}:worker`;
        this.leaseMs = options.leaseMs ?? (Number(process.env.JOB_LEASE_MS) || 120000);
        this.pollIntervalMs = options.pollIntervalMs ?? 1000;
        this.slots = {
            [JobLane.Heavy]: Math.max(1, options.slots?.[JobLane.Heavy] ?? fromEnv('JOB_HEAVY_SLOTS', HEAVY_SLOTS)),
            [JobLane.Light]: Math.max(1, options.slots?.[JobLane.Light] ?? fromEnv('JOB_LIGHT_SLOTS', LIGHT_SLOTS))
        };
        this.minFreeMemoryMb = options.minFreeMemoryMb ?? fromEnv('JOB_HEAVY_MIN_FREE_MB', MIN_FREE_MEMORY_MB);
        this.#memory = options.memory ?? hostMemory;
    }

    start(): void{
        if(this.#running) return;
        this.#running = true;
        logger.info(`job runner ${this.workerId} started (node=${this.nodeId}, heavy=${this.slots[JobLane.Heavy]}, light=${this.slots[JobLane.Light]})`, { scope: 'orchestrator.runner' });
        this.#schedule();
    }

    stop(): void{
        this.#running = false;
        this.#stopped = true;
        if(this.#timer) clearTimeout(this.#timer);
        this.#timer = null;
    }

    /*
     * Runs every due job, up to each lane's slots at once, and returns when none is due and none is
     * still running. While jobs run it looks for new ones every poll, so a job queued behind a long
     * build starts as soon as its lane has a free slot instead of when the build ends.
     */
    async processDue(): Promise<number>{
        let processed = 0;
        while(processed < MAX_PROCESSED_PER_PASS){
            await this.sweep();
            const settled = this.#settled;
            processed += await this.#fill();
            const running = [...this.#inFlight[JobLane.Heavy], ...this.#inFlight[JobLane.Light]];
            if(running.length > 0){
                await this.#settleOrPoll(running);
                continue;
            }
            if(this.#settled === settled) break;
        }
        return processed;
    }

    async sweep(): Promise<number>{
        const result = await Job.update(
            { status: JobStatus.Delayed, runAt: LessThanOrEqual(new Date()) },
            { status: JobStatus.Queued }
        );
        return result.affected ?? 0;
    }

    /*
     * One claim at a time per node: the advisory lock makes the held-lock check and the claim a single
     * step, so two slots, or two processes on the same node, never take two jobs with the same lock key.
     */
    claim(lane?: JobLane): Promise<Job | null>{
        return Job.getRepository().manager.transaction(async (manager) => {
            await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`quantum:job-claim:${this.nodeId}`]);
            const job = await this.#due(manager, lane);
            if(job === null) return null;
            return this.#markActive(manager, job, new Date());
        });
    }

    async #due(manager: EntityManager, lane: JobLane | undefined): Promise<Job | null>{
        const now = new Date();
        const due = manager.createQueryBuilder(Job, 'job')
            .where('job.nodeId = :nodeId', { nodeId: this.nodeId })
            .andWhere('job.runAt <= :now', { now })
            .andWhere('(job.status = :queued OR (job.status = :active AND job.lockedUntil <= :now))', {
                queued: JobStatus.Queued,
                active: JobStatus.Active
            })
            .andWhere(`(
                job.lockKey IS NULL
                OR job.lockKey NOT IN (
                    SELECT held."lockKey"
                    FROM ${Job.getRepository().metadata.tablePath} held
                    WHERE held."nodeId" = :nodeId
                      AND held.status = :active
                      AND held."lockedUntil" > :now
                      AND held."lockKey" IS NOT NULL
                )
            )`)
            .orderBy('job.priority', 'DESC')
            .addOrderBy('job.runAt', 'ASC')
            .addOrderBy('job.id', 'ASC')
            .setLock('pessimistic_write')
            .setOnLocked('skip_locked');

        if(lane !== undefined) due.andWhere('job.type IN (:...types)', { types: typesOf(lane) });

        return due.getOne();
    }

    async #markActive(manager: EntityManager, job: Job, now: Date): Promise<Job>{
        job.status = JobStatus.Active;
        job.claimedBy = this.workerId;
        job.lockedUntil = new Date(now.getTime() + this.leaseMs);
        job.attempts += 1;
        await manager.save(job);
        return job;
    }

    async #fill(): Promise<number>{
        let started = 0;
        for(const lane of LANES){
            while(this.#admits(lane)){
                const job = await this.claim(lane);
                if(job === null) break;
                this.#launch(lane, job);
                started++;
            }
        }
        return started;
    }

    /*
     * A lane takes a job while it has a free slot. A heavy job past the first also needs the host to
     * have `minFreeMemoryMb` available, so two builds never push the node into swap; the first always
     * runs, so a tight host still makes progress.
     */
    #admits(lane: JobLane): boolean{
        if(this.#stopped) return false;
        const running = this.#inFlight[lane].size;
        if(running >= this.slots[lane]) return false;
        if(lane === JobLane.Light || running === 0) return true;
        return this.#memory.availableMb() >= this.minFreeMemoryMb;
    }

    #launch(lane: JobLane, job: Job): void{
        const run: Promise<void> = this.#process(job).finally(() => {
            this.#inFlight[lane].delete(run);
            this.#settled += 1;
        });
        this.#inFlight[lane].add(run);
    }

    async #settleOrPoll(running: Promise<void>[]): Promise<void>{
        let timer: NodeJS.Timeout | null = null;
        const poll = new Promise<void>((resolve) => { timer = setTimeout(resolve, this.pollIntervalMs); });
        try{
            await Promise.race([...running, poll]);
        }finally{
            if(timer) clearTimeout(timer);
        }
    }

    async #process(job: Job): Promise<void>{
        const handler = this.handlers[job.type];
        // A job that outlives its lease keeps it, so no other worker picks it up while it still runs.
        const renewal = setInterval(() => void this.#renew(job), this.leaseMs / 3);
        try{
            if(!handler) throw new Error(`Orchestrator::Dispatch::UnknownJobType::${job.type}`);
            await handler(job);
            await this.#complete(job);
        }catch(error){
            const message = error instanceof Error ? error.message : String(error);
            await this.#fail(job, message);
            logger.error(`job ${job.id} (${job.type}) failed: ${message}`, error, { scope: 'orchestrator.runner' });
        }finally{
            clearInterval(renewal);
        }
    }

    async #renew(job: Job): Promise<void>{
        await Job.update(
            { id: job.id, claimedBy: this.workerId, status: JobStatus.Active },
            { lockedUntil: new Date(Date.now() + this.leaseMs) }
        ).catch((error) => logger.warn(`could not renew the lease of job ${job.id} — ${(error as Error).message}`, { scope: 'orchestrator.runner' }));
    }

    async #complete(job: Job): Promise<void>{
        await Job.update(
            { id: job.id, claimedBy: this.workerId },
            { status: JobStatus.Completed, lockedUntil: null, result: {} }
        );
    }

    async #fail(job: Job, error: string): Promise<void>{
        if(job.attempts < job.maxAttempts){
            const delay = job.backoffMs * Math.pow(2, Math.max(0, job.attempts - 1));
            await Job.update(
                { id: job.id, claimedBy: this.workerId },
                { status: JobStatus.Delayed, error, runAt: new Date(Date.now() + delay), lockedUntil: null, claimedBy: null }
            );
            return;
        }
        await Job.update(
            { id: job.id, claimedBy: this.workerId },
            { status: JobStatus.Failed, error, lockedUntil: null, claimedBy: null }
        );
    }

    #schedule(): void{
        if(!this.#running) return;
        this.#timer = setTimeout(() => void this.#tick(), this.pollIntervalMs);
    }

    async #tick(): Promise<void>{
        if(!this.#running) return;
        try{
            await this.processDue();
        }catch(error){
            logger.error('job runner tick failed', error, { scope: 'orchestrator.runner' });
        }finally{
            this.#schedule();
        }
    }
}
