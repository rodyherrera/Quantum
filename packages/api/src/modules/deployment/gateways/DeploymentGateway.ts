import BaseGateway, { Channel, Connection, OnDisconnect, OnMessage, Payload } from '@pollium/readable/gateway/Gateway';
import { eventBus } from '@pollium/readable/events/EventBus';
import { Middleware } from '@pollium/readable/http/middleware';
import { parseOrdinal } from '@pollium/readable/http/params';
import { SocketAuthenticatedRoute } from '@pollium/readable/auth/guards';
import { CurrentPrincipal } from '@pollium/readable/auth/params';
import type { Principal } from '@pollium/readable/auth/sessions';
import Repository from '@/modules/repository/models/Repository';
import OrganizationMembership from '@/modules/organization/models/OrganizationMembership';
import { UserRole } from '@quantum/contracts/modules/user/domain';
import { DeploymentErrors } from '@quantum/contracts/modules/deployment/errors';
import { deploymentGateway, type DeploymentSubscribed } from '@quantum/contracts/modules/deployment/gateway';
import type { DeploymentStatus } from '@quantum/contracts/modules/deployment/domain';

const roomOf = (repositoryId: number): string => `deployment:repo:${repositoryId}`;

interface StatusPayload{
    deploymentId: number;
    repositoryId: number;
    status: DeploymentStatus;
}

@Channel(deploymentGateway.channel)
@Middleware(SocketAuthenticatedRoute)
export default class DeploymentGateway extends BaseGateway{
    #watching = new WeakMap<Connection, number>();

    constructor(){
        super();
        eventBus.on('deployment.statusChanged', (payload) => this.#status('deployment.statusChanged', payload));
        eventBus.on('deployment.completed', (payload) => this.#status('deployment.completed', payload));
        eventBus.on('deployment.log', ({ deploymentId, repositoryId, line }) => {
            this.connections.sendToRoom(roomOf(repositoryId), { type: 'deployment.log', data: { deploymentId, line } });
        });
    }

    @OnMessage('subscribe')
    async subscribe(
        @CurrentPrincipal() principal: Principal,
        @Payload() frame: { repositoryId?: unknown },
        @Connection() connection: Connection
    ): Promise<DeploymentSubscribed>{
        const repositoryId = parseOrdinal(frame.repositoryId);
        await this.#assertAccess(principal, repositoryId);

        const previous = this.#watching.get(connection);
        if(previous !== undefined) this.connections.leave(connection, roomOf(previous));

        this.#watching.set(connection, repositoryId);
        this.connections.join(connection, roomOf(repositoryId));
        return { repositoryId };
    }

    @OnDisconnect()
    disconnect(@Connection() connection: Connection){
        this.#watching.delete(connection);
    }

    async #assertAccess({ user }: Principal, repositoryId: number): Promise<void>{
        const repository = await Repository.findOneBy({ id: repositoryId });
        if(!repository) throw DeploymentErrors.NotFound();
        if(user.role === UserRole.Admin || repository.userId === user.id) return;

        const member = repository.organizationId !== null
            && await OrganizationMembership.existsBy({ userId: user.id, organizationId: repository.organizationId });
        if(!member) throw DeploymentErrors.Forbidden();
    }

    #status(type: string, { deploymentId, repositoryId, status }: StatusPayload): void{
        this.connections.sendToRoom(roomOf(repositoryId), { type, data: { deploymentId, status } });
    }
}
