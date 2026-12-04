import BaseController, { Route } from '@pollium/readable/http/Controller';
import { OrdinalParam, Query } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import MetricService from '../services/MetricService';
import TemplateInstallService from '@/modules/template/services/TemplateInstallService';
import DatabaseService from '@/modules/database/services/DatabaseService';
import { OwnedRepository, RepositoryOwnershipRoute } from '@/modules/repository/middlewares/RepositoryOwnershipRoute';
import type Repository from '@/modules/repository/models/Repository';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import type { MetricSeriesQuery, StackSeriesQuery } from '@quantum/contracts/modules/metric/http';

/* Each app's series is read through the same check its own page uses, so an app out of reach answers the same way. */
@Middleware(TenantGuard())
export default class MetricController extends BaseController{
    #service = new MetricService();
    #installs = new TemplateInstallService();
    #databases = new DatabaseService();

    @Route(metricRoutes.byRepository)
    @Middleware(RepositoryOwnershipRoute)
    byRepository(@OwnedRepository() repository: Repository, @Query() query: MetricSeriesQuery){
        return this.#service.byRepository(repository, query.minutes, query.points);
    }

    @Route(metricRoutes.byInstall)
    async byInstall(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Query() query: StackSeriesQuery){
        const install = await this.#installs.get(tenant, id);
        return this.#service.byInstall(install, query.minutes, query.points, query.service);
    }

    @Route(metricRoutes.byDatabase)
    async byDatabase(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Query() query: MetricSeriesQuery){
        const database = await this.#databases.getOwned(tenant, id);
        return this.#service.byDatabase(database, query.minutes, query.points);
    }
}
