import { DefineEventGroup, Event } from '@pollium/readable/events/EventBus';
import OrchestratorService from '../orchestrator/OrchestratorService';
import type { OrganizationDeletedPayload } from '@/modules/organization/contracts/domain/events';

@DefineEventGroup('organization')
export default class OrganizationEvents{
    #orchestrator = new OrchestratorService();

    @Event('deleted')
    deleted({ organizationId }: OrganizationDeletedPayload){
        return this.#orchestrator.orgCascadeDelete(organizationId);
    }
}
