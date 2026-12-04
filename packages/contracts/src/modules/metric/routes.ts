import { get } from '@pollium/readable-contracts/routing';
import type { MetricQuery, MetricSeriesQuery } from './http';
import type { Metric, MetricSeries, MonitoredContainer } from './domain';

export const metricRoutes = {
    containers: get<MonitoredContainer[]>('/metric/container'),
    byContainer: get<Metric[], MetricQuery>('/metric/container/:containerId'),
    byRepository: get<MetricSeries, MetricSeriesQuery>('/metric/repository/:id')
};
