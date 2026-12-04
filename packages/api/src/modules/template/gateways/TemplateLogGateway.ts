import BaseGateway, { Channel, Connection, OnDisconnect, OnMessage, Payload } from '@pollium/readable/gateway/Gateway';
import { Middleware } from '@pollium/readable/http/middleware';
import { OrdinalParam } from '@pollium/readable/http/params';
import { SocketAuthenticatedRoute } from '@pollium/readable/auth/guards';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import RuntimeLogService, { type RuntimeLogStream } from '@/modules/repository/services/RuntimeLogService';
import TemplateInstallService from '../services/TemplateInstallService';
import { serviceNameOf } from '../services/serviceName';
import { templateLogsChannel, type StackServiceTarget, type StackTerminalJoined } from '@quantum/contracts/modules/template/gateway';

@Channel(templateLogsChannel)
@Middleware(SocketAuthenticatedRoute)
export default class TemplateLogGateway extends BaseGateway{
    readonly #streams = new WeakMap<Connection, RuntimeLogStream>();
    readonly #logs = new RuntimeLogService();
    readonly #installs = new TemplateInstallService();

    @OnMessage('logs.subscribe')
    async subscribe(
        @CurrentUser() userId: number,
        @Connection() connection: Connection,
        @OrdinalParam('installId') installId: number,
        @Payload() target: StackServiceTarget
    ): Promise<StackTerminalJoined>{
        const container = await this.#installs.containerForUser(userId, installId, serviceNameOf(target));

        this.#streams.get(connection)?.stop();
        this.#streams.set(connection, await this.#logs.followContainer(container, {
            line: (line) => { connection.send('logs.line', { line }); },
            end: () => { connection.send('logs.end', {}); }
        }));

        return { templateInstallId: installId, container: container.name };
    }

    @OnDisconnect()
    disconnect(@Connection() connection: Connection): void{
        this.#streams.get(connection)?.stop();
        this.#streams.delete(connection);
    }
}
