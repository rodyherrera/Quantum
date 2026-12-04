import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import { Tenant } from '../middlewares/Tenant';
import { TenantGuard } from '../middlewares/TenantGuard';
import { RequirePermission } from '../middlewares/RequirePermission';
import OrganizationService from '../services/OrganizationService';
import { organizationRoutes } from '@quantum/contracts/modules/organization/routes';
import type { CreateOrganizationInput, UpdateOrganizationInput } from '@quantum/contracts/modules/organization/http';

@Middleware(TenantGuard())
export default class OrganizationController extends BaseController{
    #service = new OrganizationService();

    @Route(organizationRoutes.list)
    list(@Tenant() tenant: Tenant){
        return this.#service.listForTenant(tenant);
    }

    @Route(organizationRoutes.create)
    @Status(201)
    create(@CurrentUser() userId: number, @Body() body: CreateOrganizationInput){
        return this.#service.create(userId, body);
    }

    @Route(organizationRoutes.current)
    current(@Tenant() tenant: Tenant){
        return this.#service.currentFor(tenant);
    }

    @Route(organizationRoutes.update)
    @Middleware(RequirePermission('org:settings'))
    update(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant, @Body() body: UpdateOrganizationInput){
        this.#assertMembership(id, tenant);
        return this.#service.update(id, body);
    }

    @Route(organizationRoutes.remove)
    @Middleware(RequirePermission('org:delete'))
    async remove(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        this.#assertMembership(id, tenant);
        await this.#service.remove(id);
    }

    #assertMembership(orgId: number, tenant: Tenant){
        if(tenant.isPlatformAdmin || tenant.organizationIds.includes(orgId)) return;
        throw TenancyErrors.OrganizationNotFound();
    }
}
