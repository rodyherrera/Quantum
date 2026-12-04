import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import { RequirePermission } from '@/modules/organization/middlewares/RequirePermission';
import DatabaseService from '../services/DatabaseService';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import type { CreateDatabaseInput, RestoreDatabaseInput } from '@quantum/contracts/modules/database/http';

@Middleware(TenantGuard())
export default class DatabaseController extends BaseController{
    #service = new DatabaseService();

    @Route(databaseRoutes.listByProject)
    list(@OrdinalParam('projectId') projectId: number, @Tenant() tenant: Tenant){
        return this.#service.listForProject(tenant, projectId);
    }

    @Route(databaseRoutes.get)
    get(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        return this.#service.get(tenant, id);
    }

    @Route(databaseRoutes.create)
    @Status(202)
    @Middleware(RequirePermission('project:write'))
    create(
        @CurrentUser() userId: number,
        @OrdinalParam('projectId') projectId: number,
        @Tenant() tenant: Tenant,
        @Body() body: CreateDatabaseInput
    ){
        return this.#service.create(userId, tenant, projectId, body);
    }

    @Route(databaseRoutes.remove)
    @Middleware(RequirePermission('deploy'))
    async remove(@CurrentUser() userId: number, @OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        await this.#service.remove(userId, tenant, id);
    }

    @Route(databaseRoutes.backup)
    @Status(202)
    @Middleware(RequirePermission('deploy'))
    async backup(@CurrentUser() userId: number, @OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        await this.#service.backup(userId, tenant, id);
    }

    @Route(databaseRoutes.restore)
    @Status(202)
    @Middleware(RequirePermission('deploy'))
    async restore(
        @CurrentUser() userId: number,
        @OrdinalParam('id') id: number,
        @Tenant() tenant: Tenant,
        @Body() body: RestoreDatabaseInput
    ){
        await this.#service.restore(userId, tenant, id, body.backupId);
    }

    @Route(databaseRoutes.connectionString)
    @Middleware(RequirePermission('deploy'))
    connectionString(@OrdinalParam('id') id: number, @Tenant() tenant: Tenant){
        return this.#service.connectionString(tenant, id);
    }
}
