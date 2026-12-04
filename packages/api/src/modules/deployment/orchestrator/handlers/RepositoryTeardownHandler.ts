import { logger } from '@pollium/readable/app/logger';
import Deployment from '../../models/Deployment';
import DockerContainer from '@/modules/docker/models/DockerContainer';
import DockerNetwork from '@/modules/docker/models/DockerNetwork';
import PortBinding from '@/modules/docker/models/PortBinding';
import ContainerOps from '../ContainerOps';
import { teardownNetwork } from '../NetworkOps';
import { failureMessage } from '../failureMessage';
import type Job from '../../models/Job';

export default class RepositoryTeardownHandler{
    async run(job: Job): Promise<void>{
        const repositoryId = job.repositoryId ?? (job.payload.repositoryId as number | undefined);
        if(repositoryId === undefined) throw new Error('Teardown::Repository::Required');

        const containers = await DockerContainer.findBy({ repositoryId });
        await Promise.all([...containers.map((container) => this.#teardown(container)), Deployment.delete({ repositoryId })]);
        logger.info(`repository ${repositoryId} torn down`, { scope: 'orchestrator.handler.teardown' });
    }

    async #teardown(container: DockerContainer): Promise<void>{
        await new ContainerOps(container).removeContainer().catch((error) =>
            logger.warn(`could not remove ${container.dockerContainerName} — ${failureMessage(error)}`, { scope: 'orchestrator.handler.teardown' }));
        const [network] = await Promise.all([
            DockerNetwork.findOneBy({ id: container.networkId }),
            PortBinding.delete({ containerId: container.id }),
            container.remove()
        ]);
        if(network){
            await teardownNetwork(network);
            await network.remove();
        }
    }
}
