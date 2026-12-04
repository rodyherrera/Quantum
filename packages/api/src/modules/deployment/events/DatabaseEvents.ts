import { DefineEventGroup, Event } from '@pollium/readable/events/EventBus';
import OrchestratorService from '../orchestrator/OrchestratorService';
import { JobType } from '@quantum/contracts/modules/deployment/domain';
import type { DatabaseProvisionRequestedPayload } from '@/modules/database/contracts/domain/events';

const JOB_OF_ACTION = {
    create: JobType.DbProvision,
    backup: JobType.DbBackup,
    restore: JobType.DbRestore,
    delete: JobType.DbDelete
} as const;

@DefineEventGroup('database')
export default class DatabaseEvents{
    #orchestrator = new OrchestratorService();

    @Event('provisionRequested')
    provisionRequested({ action, databaseId, userId, backupId, containerId }: DatabaseProvisionRequestedPayload){
        return this.#orchestrator.databaseJob(JOB_OF_ACTION[action], databaseId, { userId, backupId, containerId });
    }
}
