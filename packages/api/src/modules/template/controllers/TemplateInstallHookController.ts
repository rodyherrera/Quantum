import BaseController, { Route } from '@pollium/readable/http/Controller';
import { Header, OrdinalParam, Req } from '@pollium/readable/http/params';
import TemplateInstallService from '../services/TemplateInstallService';
import { deliveryAnswer, readDelivery } from '@/modules/github/services/githubDelivery';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import type { FastifyRequest } from 'fastify';

export default class TemplateInstallHookController extends BaseController{
    #service = new TemplateInstallService();

    @Route(templateInstallRoutes.githubHook, { body: 'stream' })
    async receive(
        @OrdinalParam('id') id: number,
        @Header('x-github-event') event: string | undefined,
        @Header('x-hub-signature-256') signature: string | undefined,
        @Req() req: FastifyRequest
    ){
        const { status, outcome } = await this.#service.githubHook(id, event, signature, await readDelivery(req));
        return deliveryAnswer(status, outcome);
    }
}
