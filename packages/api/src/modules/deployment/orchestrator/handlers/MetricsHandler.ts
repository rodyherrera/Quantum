import { LessThan, Not } from 'typeorm';
import DockerContainer from '@/modules/docker/models/DockerContainer';
import Metric from '@/modules/metric/models/Metric';
import { getDockerHost } from '../DockerHost';
import { sampleContainerStats, type ContainerRawStats } from '../metrics/stats';
import { ContainerDesiredState } from '@quantum/contracts/modules/docker/domain';
import { logger } from '@pollium/readable/app/logger';
import { mapLimit } from '@/shared/concurrency';

/* Docker answers a one-off stats call after a second sample, about a second, so containers are sampled side by side. */
const SAMPLES_IN_FLIGHT = 8;
const DAY_MS = 86_400_000;
const retentionDays = (): number => Number(process.env.METRICS_RETENTION_DAYS) || 7;

export default class MetricsHandler{
    async run(jobNodeId: string): Promise<void>{
        const nodeId = jobNodeId || 'local';
        const containers = await DockerContainer.find({ where: { desiredState: Not(ContainerDesiredState.Stopped) } });
        const sampled = containers.filter((container) => container.dockerContainerName);
        const ts = new Date();

        const rows = await mapLimit(sampled, SAMPLES_IN_FLIGHT, (container) => this.#sample(container, nodeId, ts));
        const metrics = rows.filter((row) => row !== null);
        if(metrics.length > 0) await Metric.insert(metrics);

        await Metric.delete({ ts: LessThan(new Date(ts.getTime() - retentionDays() * DAY_MS)) });
    }

    async #sample(container: DockerContainer, nodeId: string, ts: Date){
        try{
            const raw = await getDockerHost(nodeId).client().getContainer(container.dockerContainerName).stats({ stream: false }) as ContainerRawStats;
            return {
                containerId: container.id,
                organizationId: container.organizationId,
                repositoryId: container.repositoryId,
                projectId: container.projectId,
                userId: container.userId,
                nodeId,
                ...sampleContainerStats(raw),
                ts
            };
        }catch(error){
            if((error as { statusCode?: number }).statusCode !== 404){
                logger.warn(`metrics sample ${container.dockerContainerName}: ${(error as Error).message}`, { scope: 'orchestrator.handler.metrics' });
            }
            return null;
        }
    }
}
