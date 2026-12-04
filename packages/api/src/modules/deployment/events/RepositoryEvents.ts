import { DefineEventGroup, Event } from '@pollium/readable/events/EventBus';
import OrchestratorService from '../orchestrator/OrchestratorService';
import type { RepositoryDeletedPayload } from '@/modules/repository/contracts/domain/events';

@DefineEventGroup('repository')
export default class RepositoryEvents{
    #orchestrator = new OrchestratorService();

    @Event('deleted')
    deleted({ repositoryId }: RepositoryDeletedPayload){
        return this.#orchestrator.repositoryTeardown(repositoryId);
    }
}
