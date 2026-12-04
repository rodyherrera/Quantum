import { gateway } from '@pollium/readable-contracts/gateway';
import type { ActivityEvent } from './domain';

export interface ActivitySubscribed{
    organizationIds: number[];
}

export type ActivityServerFrames = {
    'subscribe': ActivitySubscribed;
    'activity.created': ActivityEvent;
};

export type ActivityMessages = {
    'subscribe': Record<never, never>;
};

export const activityGateway = gateway<ActivityServerFrames, ActivityMessages>('/activity/stream');
