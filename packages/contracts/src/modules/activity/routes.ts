import { get } from '@pollium/readable-contracts/routing';
import type { PageOf } from '@pollium/readable-contracts/http';
import type { ActivityEvent } from './domain';
import type { ActivityListQuery } from './http';

export const activityRoutes = {
    list: get<PageOf<ActivityEvent>, ActivityListQuery>('/activity')
};
