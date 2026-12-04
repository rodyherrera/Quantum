import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import { RequirePermission } from '@/modules/organization/middlewares/RequirePermission';
import TemplateService from '../services/TemplateService';
import TemplateInstallService from '../services/TemplateInstallService';
import { templateRoutes } from '@quantum/contracts/modules/template/routes';
import type { InstallTemplateInput } from '@quantum/contracts/modules/template/http';

@Middleware(TenantGuard())
export default class TemplateController extends BaseController{
    #templates = new TemplateService();
    #installs = new TemplateInstallService();

    @Route(templateRoutes.list)
    list(@Tenant() tenant: Tenant){
        return this.#templates.list(tenant);
    }

    @Route(templateRoutes.install)
    @Status(201)
    @Middleware(RequirePermission('deploy'))
    install(
        @CurrentUser() userId: number,
        @Tenant() tenant: Tenant,
        @OrdinalParam('projectId') projectId: number,
        @Body() body: InstallTemplateInput
    ){
        return this.#installs.install(userId, tenant, projectId, body);
    }
}
