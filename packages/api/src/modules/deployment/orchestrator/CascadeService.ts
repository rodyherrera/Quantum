import { logger } from '@pollium/readable/app/logger';
import { mapLimit } from '@/shared/concurrency';
import Repository from '@/modules/repository/models/Repository';
import Deployment from '../models/Deployment';
import DockerContainer from '@/modules/docker/models/DockerContainer';
import DockerNetwork from '@/modules/docker/models/DockerNetwork';
import DockerImage from '@/modules/docker/models/DockerImage';
import Database from '@/modules/database/models/Database';
import TemplateInstall from '@/modules/template/models/TemplateInstall';
import RegistryCredential from '@/modules/registry/models/RegistryCredential';
import Codespace from '@/modules/codespace/models/Codespace';
import Metric from '@/modules/metric/models/Metric';
import PortBinding from '@/modules/docker/models/PortBinding';
import ContainerOps from './ContainerOps';
import { teardownNetwork } from './NetworkOps';

const REMOVALS_IN_FLIGHT = 4;

type DeleteFn = () => Promise<{ affected?: number | null }>;

export default class CascadeService{
    async deleteByOrganization(organizationId: number): Promise<Record<string, number>>{
        const deleted: Record<string, number> = {};
        await this.#teardownContainers(organizationId);
        deleted.networks = await this.#teardownNetworks(organizationId);
        deleted.repositories = await this.#safe(() => Repository.delete({ organizationId }));
        deleted.deployments = await this.#safe(() => Deployment.delete({ organizationId }));
        deleted.databases = await this.#safe(() => Database.delete({ organizationId }));
        deleted.templateInstalls = await this.#safe(() => TemplateInstall.delete({ organizationId }));
        deleted.registryCredentials = await this.#safe(() => RegistryCredential.delete({ organizationId }));
        deleted.codespaces = await this.#safe(() => Codespace.delete({ organizationId }));
        deleted.metrics = await this.#safe(() => Metric.delete({ organizationId }));
        deleted.portBindings = await this.#safe(() => PortBinding.delete({ organizationId }));
        deleted.images = await this.#safe(() => DockerImage.delete({ organizationId }));
        logger.info(`organization ${organizationId} cascade complete`, { scope: 'orchestrator.cascade' });
        return deleted;
    }

    async #teardownContainers(organizationId: number): Promise<void>{
        const containers = await DockerContainer.find({ where: { organizationId } });
        await mapLimit(containers, REMOVALS_IN_FLIGHT, (container) => new ContainerOps(container).removeContainer().catch(() => {
            logger.warn(`cascade: could not remove container ${container.dockerContainerName}`, { scope: 'orchestrator.cascade' });
        }));
        await this.#safe(() => DockerContainer.delete({ organizationId }));
    }

    async #teardownNetworks(organizationId: number): Promise<number>{
        const networks = await DockerNetwork.find({ where: { organizationId } });
        await Promise.all(networks.map((network) => teardownNetwork(network).catch(() => undefined)));
        await this.#safe(() => DockerNetwork.delete({ organizationId }));
        return networks.length;
    }

    async #safe(fn: DeleteFn): Promise<number>{
        try{
            const result = await fn();
            return result.affected ?? 0;
        }catch(error){
            logger.warn(`cascade delete failed: ${(error as Error).message}`, { scope: 'orchestrator.cascade' });
            return 0;
        }
    }
}
