import BaseGateway, { Channel, Connection, OnDisconnect, OnMessage } from '@pollium/readable/gateway/Gateway';
import { Middleware } from '@pollium/readable/http/middleware';
import { OrdinalParam } from '@pollium/readable/http/params';
import { SocketAuthenticatedRoute } from '@pollium/readable/auth/guards';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import RepositoryService from '../services/RepositoryService';
import RuntimeLogService, { type RuntimeLogStream } from '../services/RuntimeLogService';
import { repositoryTenantOf } from '../services/repositoryTenant';
import { repositoryLogsChannel, type RuntimeLogsSubscribed } from '@quantum/contracts/modules/repository/logs';

@Channel(repositoryLogsChannel)
@Middleware(SocketAuthenticatedRoute)
export default class RuntimeLogGateway extends BaseGateway{
    readonly #streams = new WeakMap<Connection, RuntimeLogStream>();
    readonly #logs = new RuntimeLogService();

    @OnMessage('logs.subscribe')
    async subscribe(
        @CurrentUser() userId: number,
        @Connection() connection: Connection,
        @OrdinalParam('repositoryId') repositoryId: number
    ): Promise<RuntimeLogsSubscribed>{
        const repository = await new RepositoryService().getOwned(userId, await repositoryTenantOf(userId), repositoryId);

        this.#streams.get(connection)?.stop();
        this.#streams.set(connection, await this.#logs.follow(repository, {
            line: (line) => { connection.send('logs.line', { line }); },
            end: () => { connection.send('logs.end', {}); }
        }));

        return { repositoryId: repository.id };
    }

    @OnDisconnect()
    disconnect(@Connection() connection: Connection): void{
        this.#streams.get(connection)?.stop();
        this.#streams.delete(connection);
    }
}
