import { DefineEventGroup, Event } from '@pollium/readable/events/EventBus';
import OrchestratorService, { type DeployOptions } from '../orchestrator/OrchestratorService';
import type { DeploymentRequestedPayload, DeploymentRollbackRequestedPayload } from '@/modules/repository/contracts/domain/events';

@DefineEventGroup('deployment')
export default class DeploymentEvents{
    #orchestrator = new OrchestratorService();

    @Event('requested')
    requested({ repositoryId, reason, commit, userId }: DeploymentRequestedPayload){
        return this.#orchestrator.deploy(repositoryId, {
            reason: reason as DeployOptions['reason'],
            commit: commit ?? undefined,
            userId: userId ?? undefined
        });
    }

    @Event('rollbackRequested')
    rollbackRequested({ repositoryId, deploymentId, userId }: DeploymentRollbackRequestedPayload){
        return this.#orchestrator.deploy(repositoryId, { reason: 'rollback', rollbackTo: deploymentId, userId });
    }
}
