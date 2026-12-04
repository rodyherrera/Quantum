import { DefineEventGroup, Event } from '@pollium/readable/events/EventBus';
import OrchestratorService from '../orchestrator/OrchestratorService';
import { JobType } from '@quantum/contracts/modules/deployment/domain';
import type { TemplateInstalledPayload, TemplateUninstalledPayload } from '@/modules/template/contracts/domain/events';

@DefineEventGroup('template')
export default class TemplateEvents{
    #orchestrator = new OrchestratorService();

    @Event('installed')
    installed({ templateInstallId, userId, projectId }: TemplateInstalledPayload){
        return this.#orchestrator.templateJob(JobType.TemplateInstall, templateInstallId, { userId, projectId });
    }

    @Event('uninstalled')
    uninstalled({ templateInstallId, userId, services, networkId }: TemplateUninstalledPayload){
        return this.#orchestrator.templateJob(JobType.TemplateUninstall, templateInstallId, {
            userId: userId ?? undefined,
            payload: { services, networkId }
        });
    }
}
