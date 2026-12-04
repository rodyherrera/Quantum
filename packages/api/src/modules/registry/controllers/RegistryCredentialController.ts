import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import { RequirePermission } from '@/modules/organization/middlewares/RequirePermission';
import RegistryCredentialService from '../services/RegistryCredentialService';
import { registryCredentialRoutes } from '@quantum/contracts/modules/registry/routes';
import type { CreateRegistryCredentialInput } from '@quantum/contracts/modules/registry/http';

@Middleware(TenantGuard())
export default class RegistryCredentialController extends BaseController{
    #service = new RegistryCredentialService();

    @Route(registryCredentialRoutes.listByOrganization)
    list(@OrdinalParam('orgId') orgId: number, @Tenant() tenant: Tenant){
        return this.#service.listForOrg(tenant, orgId);
    }

    @Route(registryCredentialRoutes.create)
    @Status(201)
    @Middleware(RequirePermission('registry:manage'))
    create(@OrdinalParam('orgId') orgId: number, @Tenant() tenant: Tenant, @Body() body: CreateRegistryCredentialInput){
        return this.#service.create(tenant, orgId, body);
    }

    @Route(registryCredentialRoutes.remove)
    @Middleware(RequirePermission('registry:manage'))
    async remove(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        await this.#service.remove(tenant, id);
    }
}
