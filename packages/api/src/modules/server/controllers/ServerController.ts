import BaseController, { Route } from '@pollium/readable/http/Controller';
import { Middleware } from '@pollium/readable/http/middleware';
import { AuthenticatedRoute } from '@pollium/readable/auth/guards';
import { publicAddress } from '@/modules/deployment/orchestrator/publicAddress';
import HealthService from '../services/HealthService';
import { serverRoutes } from '@quantum/contracts/modules/server/routes';

export default class ServerController extends BaseController{
    #health = new HealthService();

    @Route(serverRoutes.health)
    health(){
        return this.#health.snapshot();
    }

    @Route(serverRoutes.publicAddress)
    @Middleware(AuthenticatedRoute)
    async publicAddress(){
        return { host: await publicAddress() };
    }
}
