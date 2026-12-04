import { DefineEventGroup, Event } from '@pollium/readable/events/EventBus';
import OrchestratorService from '../orchestrator/OrchestratorService';
import type { ProjectDeletedPayload } from '@/modules/project/contracts/domain/events';

@DefineEventGroup('project')
export default class ProjectEvents{
    #orchestrator = new OrchestratorService();

    @Event('deleted')
    deleted({ projectId }: ProjectDeletedPayload){
        return this.#orchestrator.projectCascadeDelete(projectId);
    }
}
