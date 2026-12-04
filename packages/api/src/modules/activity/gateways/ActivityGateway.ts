import BaseGateway, { Channel, Connection, OnMessage } from '@pollium/readable/gateway/Gateway';
import { eventBus } from '@pollium/readable/events/EventBus';
import { Middleware } from '@pollium/readable/http/middleware';
import { SocketAuthenticatedRoute } from '@pollium/readable/auth/guards';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import { organizationIdsOf } from '@/modules/organization/services/organizationIdsOf';
import ActivityEvent from '../models/ActivityEvent';
import { activityGateway, type ActivitySubscribed } from '@quantum/contracts/modules/activity/gateway';

const roomOf = (organizationId: number): string => `activity:org:${organizationId}`;

@Channel(activityGateway.channel)
@Middleware(SocketAuthenticatedRoute)
export default class ActivityGateway extends BaseGateway{
    constructor(){
        super();
        eventBus.on('activity.created', ({ activityEventId }) => this.#created(activityEventId));
    }

    @OnMessage('subscribe')
    async subscribe(@CurrentUser() userId: number, @Connection() connection: Connection): Promise<ActivitySubscribed>{
        const organizationIds = await organizationIdsOf(userId);
        for(const organizationId of organizationIds) this.connections.join(connection, roomOf(organizationId));
        return { organizationIds };
    }

    async #created(activityEventId: number): Promise<void>{
        const activity = await ActivityEvent.findOneBy({ id: activityEventId });
        if(activity?.organizationId === null || activity?.organizationId === undefined) return;
        this.connections.sendToRoom(roomOf(activity.organizationId), { type: 'activity.created', data: activity });
    }
}
