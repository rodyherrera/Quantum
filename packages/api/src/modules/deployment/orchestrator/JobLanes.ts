import { JobType } from '@quantum/contracts/modules/deployment/domain';

/*
 * A heavy job builds an image or moves a database's data, and holds a lot of memory for minutes; a light
 * job starts, stops or samples a container in seconds. Each lane has its own slots, so a long build never
 * holds back a restart or the reconcile.
 */
export enum JobLane{
    Heavy = 'heavy',
    Light = 'light'
}

export const LANES: readonly JobLane[] = [JobLane.Heavy, JobLane.Light];

const HEAVY = new Set<JobType>([
    JobType.Deploy,
    JobType.Redeploy,
    JobType.Build,
    JobType.TemplateInstall,
    JobType.CodespaceProvision,
    JobType.DbProvision,
    JobType.DbBackup,
    JobType.DbRestore
]);

export const laneOf = (type: JobType): JobLane => HEAVY.has(type) ? JobLane.Heavy : JobLane.Light;

export const typesOf = (lane: JobLane): JobType[] => Object.values(JobType).filter((type) => laneOf(type) === lane);
