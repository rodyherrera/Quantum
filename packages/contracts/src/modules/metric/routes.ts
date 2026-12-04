import { get } from '@pollium/readable-contracts/routing';
import type { MetricQuery } from './http';
import type { Metric, MonitoredContainer } from './domain';

export const metricRoutes = {
    containers: get<MonitoredContainer[]>('/metric/container'),
    byContainer: get<Metric[], MetricQuery>('/metric/container/:containerId')
};
