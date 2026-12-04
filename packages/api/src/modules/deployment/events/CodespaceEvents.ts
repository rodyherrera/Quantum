import { DefineEventGroup, Event } from '@pollium/readable/events/EventBus';
import OrchestratorService from '../orchestrator/OrchestratorService';
import { JobType } from '@quantum/contracts/modules/deployment/domain';
import type { CodespaceProvisionRequestedPayload } from '@/modules/codespace/contracts/domain/events';

@DefineEventGroup('codespace')
export default class CodespaceEvents{
    #orchestrator = new OrchestratorService();

    @Event('provisionRequested')
    provisionRequested({ action, codespaceId, userId, containerId, networkId }: CodespaceProvisionRequestedPayload){
        if(action !== 'delete') return this.#orchestrator.codespaceJob(JobType.CodespaceProvision, codespaceId, { userId });
        return this.#orchestrator.codespaceJob(JobType.CodespaceDelete, codespaceId, {
            userId,
            payload: { containerId: containerId ?? null, networkId: networkId ?? null }
        });
    }
}
