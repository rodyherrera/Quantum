import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import { RequirePermission } from '@/modules/organization/middlewares/RequirePermission';
import CodespaceService from '../services/CodespaceService';
import { codespaceRoutes } from '@quantum/contracts/modules/codespace/routes';
import type { CreateCodespaceInput } from '@quantum/contracts/modules/codespace/http';

@Middleware(TenantGuard())
export default class CodespaceController extends BaseController{
    #service = new CodespaceService();

    @Route(codespaceRoutes.listByProject)
    listByProject(@OrdinalParam('projectId') projectId: number, @Tenant() tenant: Tenant){
        return this.#service.listForProject(tenant, projectId);
    }

    @Route(codespaceRoutes.create)
    @Status(201)
    @Middleware(RequirePermission('deploy'))
    create(
        @CurrentUser() userId: number,
        @OrdinalParam('projectId') projectId: number,
        @Tenant() tenant: Tenant,
        @Body() body: CreateCodespaceInput
    ){
        return this.#service.create(userId, tenant, projectId, body);
    }

    @Route(codespaceRoutes.access)
    @Middleware(RequirePermission('deploy'))
    access(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        return this.#service.access(tenant, id);
    }

    @Route(codespaceRoutes.forRepository)
    forRepository(@CurrentUser() userId: number, @OrdinalParam('repositoryId') repositoryId: number, @Tenant() tenant: Tenant){
        return this.#service.forRepository(userId, tenant, repositoryId);
    }

    @Route(codespaceRoutes.openForRepository)
    @Middleware(RequirePermission('deploy'))
    openForRepository(@CurrentUser() userId: number, @OrdinalParam('repositoryId') repositoryId: number, @Tenant() tenant: Tenant){
        return this.#service.openForRepository(userId, tenant, repositoryId);
    }

    @Route(codespaceRoutes.forInstall)
    forInstall(@OrdinalParam('installId') installId: number, @Tenant() tenant: Tenant){
        return this.#service.forInstall(tenant, installId);
    }

    @Route(codespaceRoutes.openForInstall)
    @Middleware(RequirePermission('deploy'))
    openForInstall(@CurrentUser() userId: number, @OrdinalParam('installId') installId: number, @Tenant() tenant: Tenant){
        return this.#service.openForInstall(userId, tenant, installId);
    }

    @Route(codespaceRoutes.stop)
    @Middleware(RequirePermission('deploy'))
    stop(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        return this.#service.stop(tenant, id);
    }

    @Route(codespaceRoutes.remove)
    @Middleware(RequirePermission('deploy'))
    async remove(@CurrentUser() userId: number, @OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        await this.#service.remove(userId, tenant, id);
    }
}
