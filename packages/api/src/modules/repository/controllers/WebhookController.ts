import BaseController, { Route } from '@pollium/readable/http/Controller';
import { Header, OrdinalParam, Req } from '@pollium/readable/http/params';
import WebhookService from '../services/WebhookService';
import { deliveryAnswer, readDelivery } from '@/modules/github/services/githubDelivery';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import type { FastifyRequest } from 'fastify';

export default class WebhookController extends BaseController{
    #service = new WebhookService();

    @Route(repositoryRoutes.webhook, { body: 'stream' })
    async receive(
        @OrdinalParam('repositoryId') repositoryId: number,
        @Header('x-hub-signature-256') signature: string | undefined,
        @Req() req: FastifyRequest
    ){
        const { status, outcome } = await this.#service.handle(repositoryId, signature, await readDelivery(req));
        return deliveryAnswer(status, outcome);
    }
}
