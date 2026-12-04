import BaseController, { Route } from '@pollium/readable/http/Controller';
import { OrdinalParam, Query } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { Tenant } from '@/modules/organization/middlewares/Tenant';
import { TenantGuard } from '@/modules/organization/middlewares/TenantGuard';
import MetricService from '../services/MetricService';
import TemplateInstallService from '@/modules/template/services/TemplateInstallService';
import { OwnedRepository, RepositoryOwnershipRoute } from '@/modules/repository/middlewares/RepositoryOwnershipRoute';
import type Repository from '@/modules/repository/models/Repository';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import type { MetricQuery, MetricSeriesQuery } from '@quantum/contracts/modules/metric/http';

@Middleware(TenantGuard())
export default class MetricController extends BaseController{
    #service = new MetricService();
    #installs = new TemplateInstallService();

    @Route(metricRoutes.containers)
    containers(@Tenant() tenant: Tenant){
        return this.#service.containers(tenant);
    }

    @Route(metricRoutes.byContainer)
    byContainer(
        @OrdinalParam('containerId') containerId: number,
        @Tenant() tenant: Tenant,
        @Query() query: MetricQuery
    ){
        return this.#service.byContainer(tenant, containerId, query.limit, query.minutes);
    }

    @Route(metricRoutes.byRepository)
    @Middleware(RepositoryOwnershipRoute)
    byRepository(@OwnedRepository() repository: Repository, @Query() query: MetricSeriesQuery){
        return this.#service.byRepository(repository, query.minutes, query.points);
    }

    @Route(metricRoutes.byInstall)
    async byInstall(@Tenant() tenant: Tenant, @OrdinalParam('id') id: number, @Query() query: MetricSeriesQuery){
        // The stack is read the way its own page reads it, so a stack out of reach answers the same 404.
        const install = await this.#installs.get(tenant, id);
        return this.#service.byInstall(install, query.minutes, query.points);
    }
}
