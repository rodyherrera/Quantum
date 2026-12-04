import BaseGateway, { Channel, Connection, OnDisconnect, OnMessage, Payload } from '@pollium/readable/gateway/Gateway';
import { Middleware } from '@pollium/readable/http/middleware';
import { OrdinalParam } from '@pollium/readable/http/params';
import { SocketAuthenticatedRoute } from '@pollium/readable/auth/guards';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import TerminalSessionService from '@/modules/repository/services/TerminalSessionService';
import TerminalSessions from '@/modules/repository/services/TerminalSessions';
import TemplateInstallService from '../services/TemplateInstallService';
import { serviceNameOf } from '../services/serviceName';
import { templateTerminalChannel, type StackServiceTarget, type StackTerminalJoined } from '@quantum/contracts/modules/template/gateway';
import type { TerminalInputPayload, TerminalResizePayload } from '@quantum/contracts/modules/repository/gateway';

@Channel(templateTerminalChannel)
@Middleware(SocketAuthenticatedRoute)
export default class TemplateTerminalGateway extends BaseGateway{
    readonly #sessions = new TerminalSessions();
    readonly #terminal = new TerminalSessionService();
    readonly #installs = new TemplateInstallService();

    @OnMessage('terminal.join')
    async join(
        @CurrentUser() userId: number,
        @Connection() connection: Connection,
        @OrdinalParam('installId') installId: number,
        @Payload() target: StackServiceTarget
    ): Promise<StackTerminalJoined>{
        const container = await this.#installs.containerForUser(userId, installId, serviceNameOf(target));
        this.#sessions.attach(connection, await this.#terminal.openContainer(container, '/', this.#sessions.sinkFor(connection)));
        return { templateInstallId: installId, container: container.name };
    }

    @OnMessage('terminal.input')
    input(@Payload() { input }: TerminalInputPayload, @Connection() connection: Connection): void{
        this.#sessions.write(connection, input);
    }

    @OnMessage('terminal.resize')
    resize(@Payload() { cols, rows }: TerminalResizePayload, @Connection() connection: Connection): Promise<void>{
        return this.#sessions.resize(connection, cols, rows);
    }

    @OnDisconnect()
    disconnect(@Connection() connection: Connection): void{
        this.#sessions.close(connection);
    }
}
