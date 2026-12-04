import { get } from '@pollium/readable-contracts/routing';
import type { NetworkUsageStat, ResourceUsageStat } from './domain';
import type { MinutesQuery } from './http';

export const dockerRoutes = {
    networkUsage: get<NetworkUsageStat[], MinutesQuery>('/docker/usage/network'),
    resourceUsage: get<ResourceUsageStat[], MinutesQuery>('/docker/usage/resources')
};
