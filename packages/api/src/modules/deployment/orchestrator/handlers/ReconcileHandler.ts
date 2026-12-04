import { logger } from '@pollium/readable/app/logger';
import { mapLimit } from '@/shared/concurrency';
import { In } from 'typeorm';
import DockerContainer from '@/modules/docker/models/DockerContainer';
import PortBinding from '@/modules/docker/models/PortBinding';
import Deployment from '../../models/Deployment';
import Job from '../../models/Job';
import ContainerOps from '../ContainerOps';
import { ensureEdge } from '../Edge';
import { clearLeftovers } from '../Release';
import { getDockerHost } from '../DockerHost';
import { ContainerDesiredState, ContainerStatus } from '@quantum/contracts/modules/docker/domain';
import { DeploymentStatus, JobStatus, JobType } from '@quantum/contracts/modules/deployment/domain';

/* Recreating a container pulls and starts it, so only a few go at once. */
const CONTAINERS_IN_FLIGHT = 4;

const DEPLOY_LOCKING_JOB_TYPES: JobType[] = [
    JobType.Deploy, JobType.Redeploy, JobType.Build, JobType.Reload,
    JobType.Start, JobType.Stop, JobType.Restart
];

export default class ReconcileHandler{

    /*
     * Looks at every container at once: the jobs in flight and the port bindings are read in one query
     * each, and a few containers are brought back side by side, which a host coming back from a reboot
     * needs most.
     */
    async run(): Promise<void>{
        const [desired, actualNames, deploying, bindings] = await Promise.all([
            DockerContainer.find(),
            this.#actualNames(),
            this.#repositoriesDeploying(),
            PortBinding.find({ select: { containerId: true, externalPort: true } })
        ]);
        const wantedPorts = new Map<number, Set<number>>();
        for(const { containerId, externalPort } of bindings){
            if(!wantedPorts.has(containerId)) wantedPorts.set(containerId, new Set());
            wantedPorts.get(containerId)!.add(externalPort);
        }

        const outcomes = await mapLimit(desired, CONTAINERS_IN_FLIGHT, (container) =>
            this.#reconcileOne(container, actualNames, deploying, wantedPorts.get(container.id) ?? new Set()));
        const recreated = outcomes.filter((outcome) => outcome === 'recreated').length;
        const started = outcomes.filter((outcome) => outcome === 'started').length;
        const skipped = outcomes.length - recreated - started;
        logger.info(`reconciled — recreated ${recreated}, started ${started}, skipped ${skipped}, total ${desired.length}`, { scope: 'orchestrator.handler.reconcile' });
    }

    async #actualNames(): Promise<Set<string>>{
        try{
            const actual = await getDockerHost().listContainers({ all: true });
            return new Set(actual.flatMap((entry) => (entry.Names || []).map((name) => name.replace(/^\//, ''))));
        }catch(error){
            logger.error('reconcile: cannot list containers', error, { scope: 'orchestrator.handler.reconcile' });
            throw error;
        }
    }

    async #reconcileOne(
        container: DockerContainer,
        actualNames: Set<string>,
        deploying: Set<number>,
        wantedPorts: Set<number>
    ): Promise<'recreated' | 'started' | 'skipped'>{
        if(container.desiredState === ContainerDesiredState.Stopped) return 'skipped';
        if(container.repositoryId && deploying.has(container.repositoryId)) return 'skipped';

        const present = container.dockerContainerName ? actualNames.has(container.dockerContainerName) : false;
        const ops = new ContainerOps(container);
        try{
            if(!present){
                await this.#recreate(ops, container);
                return 'recreated';
            }
            if(await this.#portsDrifted(ops, container, wantedPorts)) return await this.#replace(ops, container);
            if(container.status !== ContainerStatus.Running) return await this.#startOrRecreate(ops, container);
            await ops.ensureAddress();
            if(container.isRepositoryContainer){
                await clearLeftovers(container);
                await ensureEdge(container);
            }
            return 'started';
        }catch(error){
            logger.error(`reconcile failed for ${container.dockerContainerName}`, error, { scope: 'orchestrator.handler.reconcile' });
            return 'skipped';
        }
    }

    async #startOrRecreate(ops: ContainerOps, container: DockerContainer): Promise<'started' | 'recreated'>{
        try{
            await ops.start();
            return 'started';
        }catch(error){
            logger.warn(
                `reconcile: ${container.dockerContainerName} could not start, recreating it — ${(error as Error).message}`,
                { scope: 'orchestrator.handler.reconcile' }
            );
            return await this.#replace(ops, container);
        }
    }

    async #portsDrifted(ops: ContainerOps, container: DockerContainer, wanted: Set<number>): Promise<boolean>{
        const published = await ops.publishedPorts();
        // A repository app hands its ports to its edge, which keeps them in line on its own.
        if(container.isRepositoryContainer && published.size === 0) return false;

        if(wanted.size !== published.size) return true;
        return [...wanted].some((port) => !published.has(port));
    }

    async #replace(ops: ContainerOps, container: DockerContainer): Promise<'recreated'>{
        await ops.destroyContainer();
        await this.#recreate(ops, container);
        return 'recreated';
    }

    async #recreate(ops: ContainerOps, container: DockerContainer): Promise<void>{
        let imageOverride: string | undefined;
        if(container.repositoryId){
            imageOverride = await this.#lastSuccessTag(container.repositoryId);
        }
        await ops.createAndStartContainer({ imageOverride });
        await ops.relaunchRepositoryApp();
    }

    async #repositoriesDeploying(): Promise<Set<number>>{
        const jobs = await Job.find({
            where: { type: In(DEPLOY_LOCKING_JOB_TYPES), status: In([JobStatus.Active, JobStatus.Queued, JobStatus.Delayed]) },
            select: { repositoryId: true }
        });
        return new Set(jobs.flatMap((job) => job.repositoryId ?? []));
    }

    async #lastSuccessTag(repositoryId: number): Promise<string | undefined>{
        const last = await Deployment.findOne({
            where: { repositoryId, status: DeploymentStatus.Success },
            order: { createdAt: 'DESC', id: 'DESC' }
        });
        return last?.artifact?.tag || undefined;
    }
}
