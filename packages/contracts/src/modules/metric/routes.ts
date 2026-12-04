import { get } from '@pollium/readable-contracts/routing';
import type { MetricSeriesQuery, StackSeriesQuery } from './http';
import type { MetricSeries, StackMetricSeries } from './domain';

/* Every app's usage over a window, already cut into slices, for its Overview. */
export const metricRoutes = {
    byRepository: get<MetricSeries, MetricSeriesQuery>('/metric/repository/:id'),
    byInstall: get<StackMetricSeries, StackSeriesQuery>('/metric/install/:id'),
    byDatabase: get<MetricSeries, MetricSeriesQuery>('/metric/database/:id')
};
