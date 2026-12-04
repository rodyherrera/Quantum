import BaseGateway, { Channel, Connection, OnDisconnect, OnMessage, Payload } from '@pollium/readable/gateway/Gateway';
import { Middleware } from '@pollium/readable/http/middleware';
import { OrdinalParam } from '@pollium/readable/http/params';
import { RuntimeError } from '@pollium/readable/app/errors';
import { SocketAuthenticatedRoute } from '@pollium/readable/auth/guards';
import { RepositoryErrors } from '@quantum/contracts/modules/repository/errors';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import RepositoryService from '../services/RepositoryService';
import TerminalSessionService from '../services/TerminalSessionService';
import TerminalSessions from '../services/TerminalSessions';
import { repositoryTenantOf } from '../services/repositoryTenant';
import { repositoryTerminalChannel, type TerminalInputPayload, type TerminalJoined, type TerminalResizePayload } from '@quantum/contracts/modules/repository/gateway';

@Channel(repositoryTerminalChannel)
@Middleware(SocketAuthenticatedRoute)
export default class TerminalGateway extends BaseGateway{
    readonly #sessions = new TerminalSessions();

    constructor(private readonly terminal: TerminalSessionService = new TerminalSessionService()){
        super();
    }

    @OnMessage('terminal.join')
    async join(
        @CurrentUser() userId: number,
        @Connection() connection: Connection,
        @OrdinalParam('repositoryId') repositoryId: number
    ): Promise<TerminalJoined>{
        const repository = await new RepositoryService().getOwned(userId, await repositoryTenantOf(userId), repositoryId);
        try{
            this.#sessions.attach(connection, await this.terminal.open(repository, this.#sessions.sinkFor(connection)));
        }catch(error){
            if(error instanceof RuntimeError) throw error;
            throw RepositoryErrors.OperationFailed();
        }
        return { repositoryId: repository.id };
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
