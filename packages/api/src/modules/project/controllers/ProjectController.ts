import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import { RequirePermission } from '@/modules/organization/middlewares/RequirePermission';
import ProjectService from '../services/ProjectService';
import { projectRoutes } from '@quantum/contracts/modules/project/routes';
import type { CreateProjectInput, UpdateProjectInput } from '@quantum/contracts/modules/project/http';

@Middleware(TenantGuard())
export default class ProjectController extends BaseController{
    #service = new ProjectService();

    @Route(projectRoutes.listByOrganization)
    list(@OrdinalParam('orgId') orgId: number, @Tenant() tenant: Tenant){
        return this.#service.listForOrg(tenant, orgId);
    }

    @Route(projectRoutes.create)
    @Status(201)
    @Middleware(RequirePermission('project:write'))
    create(@OrdinalParam('orgId') orgId: number, @Tenant() tenant: Tenant, @Body() body: CreateProjectInput){
        return this.#service.create(tenant, orgId, body);
    }

    @Route(projectRoutes.update)
    @Middleware(RequirePermission('project:write'))
    update(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant, @Body() body: UpdateProjectInput){
        return this.#service.update(tenant, id, body);
    }

    @Route(projectRoutes.remove)
    @Middleware(RequirePermission('project:delete'))
    async remove(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        await this.#service.remove(tenant, id);
    }
}
