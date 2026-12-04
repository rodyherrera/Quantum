import BaseGateway, { Channel, Connection, OnMessage } from '@pollium/readable/gateway/Gateway';
import { eventBus } from '@pollium/readable/events/EventBus';
import { Middleware } from '@pollium/readable/http/middleware';
import { SocketAuthenticatedRoute } from '@pollium/readable/auth/guards';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import { organizationIdsOf } from '@/modules/organization/services/organizationIdsOf';
import { resourceGateway, type ResourceSubscribed } from '@quantum/contracts/modules/resource/gateway';

const roomOf = (organizationId: number): string => `resource:org:${organizationId}`;

@Channel(resourceGateway.channel)
@Middleware(SocketAuthenticatedRoute)
export default class ResourceGateway extends BaseGateway{
    constructor(){
        super();
        eventBus.on('resource.changed', ({ entity, action, organizationId }) => {
            this.connections.sendToRoom(roomOf(organizationId), { type: 'resource.changed', data: { entity, action, organizationId } });
        });
    }

    @OnMessage('subscribe')
    async subscribe(@CurrentUser() userId: number, @Connection() connection: Connection): Promise<ResourceSubscribed>{
        const organizationIds = await organizationIdsOf(userId);
        for(const organizationId of organizationIds) this.connections.join(connection, roomOf(organizationId));
        return { organizationIds };
    }
}
