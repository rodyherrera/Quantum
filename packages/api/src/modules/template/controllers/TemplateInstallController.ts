import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import { RequirePermission } from '@/modules/organization/middlewares/RequirePermission';
import TemplateInstallService from '../services/TemplateInstallService';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import type {
    CreateComposeInstallInput,
    TemplateInstallOperationInput,
    CreateSourceInstallInput,
    InspectStackSourceInput,
    UpdateComposeInput,
    UpdateStackSourceInput,
    UpdateStackVariablesInput,
    UpdateTemplateInstallInput,
    UpdateTemplateInstallEnvironmentInput
} from '@quantum/contracts/modules/template/http';

@Middleware(TenantGuard())
export default class TemplateInstallController extends BaseController{
    #service = new TemplateInstallService();

    @Route(templateInstallRoutes.listByProject)
    listByProject(@Tenant() tenant: Tenant, @OrdinalParam('projectId') projectId: number){
        return this.#service.listForProject(tenant, projectId);
    }

    @Route(templateInstallRoutes.get)
    async get(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number){
        return this.#service.present(await this.#service.get(tenant, id));
    }

    @Route(templateInstallRoutes.createCompose)
    @Status(201)
    @Middleware(RequirePermission('deploy'))
    createCompose(
        @CurrentUser() userId: number,
        @Tenant() tenant: Tenant,
        @OrdinalParam('projectId') projectId: number,
        @Body() body: CreateComposeInstallInput
    ){
        return this.#service.createCompose(userId, tenant, projectId, body);
    }

    @Route(templateInstallRoutes.updateCompose)
    @Middleware(RequirePermission('deploy'))
    updateCompose(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Body() body: UpdateComposeInput){
        return this.#service.updateCompose(tenant, id, body);
    }

    @Route(templateInstallRoutes.redeploy)
    @Middleware(RequirePermission('deploy'))
    redeploy(@CurrentUser() userId: number, @Tenant() tenant: Tenant, @OrdinalParam('id') id: number){
        return this.#service.redeploy(userId, tenant, id);
    }

    @Route(templateInstallRoutes.environment)
    environment(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number){
        return this.#service.environment(tenant, id);
    }

    @Route(templateInstallRoutes.updateEnvironment)
    @Middleware(RequirePermission('deploy'))
    updateEnvironment(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Body() body: UpdateTemplateInstallEnvironmentInput){
        return this.#service.updateEnvironment(tenant, id, body);
    }

    @Route(templateInstallRoutes.update)
    @Middleware(RequirePermission('deploy'))
    rename(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Body() body: UpdateTemplateInstallInput){
        return this.#service.rename(tenant, id, body);
    }

    @Route(templateInstallRoutes.inspectSource)
    inspectSource(@CurrentUser() userId: number, @Body() body: InspectStackSourceInput){
        return this.#service.inspectSource(userId, body);
    }

    @Route(templateInstallRoutes.createFromSource)
    @Status(201)
    @Middleware(RequirePermission('deploy'))
    createFromSource(
        @CurrentUser() userId: number,
        @Tenant() tenant: Tenant,
        @OrdinalParam('projectId') projectId: number,
        @Body() body: CreateSourceInstallInput
    ){
        return this.#service.createFromSource(userId, tenant, projectId, body);
    }

    @Route(templateInstallRoutes.updateSource)
    @Middleware(RequirePermission('deploy'))
    updateSource(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Body() body: UpdateStackSourceInput){
        return this.#service.updateSource(tenant, id, body);
    }

    @Route(templateInstallRoutes.activity)
    activity(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number){
        return this.#service.activity(tenant, id);
    }

    @Route(templateInstallRoutes.variables)
    variables(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number){
        return this.#service.variables(tenant, id);
    }

    @Route(templateInstallRoutes.updateVariables)
    @Middleware(RequirePermission('deploy'))
    updateVariables(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Body() body: UpdateStackVariablesInput){
        return this.#service.updateVariables(tenant, id, body);
    }

    @Route(templateInstallRoutes.operate)
    @Middleware(RequirePermission('deploy'))
    operate(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Body() body: TemplateInstallOperationInput){
        return this.#service.operate(tenant, id, body.operation);
    }

    @Route(templateInstallRoutes.remove)
    @Middleware(RequirePermission('deploy'))
    async remove(@CurrentUser() userId: number, @Tenant() tenant: Tenant, @OrdinalParam('id') id: number){
        await this.#service.remove(userId, tenant, id);
    }
}
