import { formatBytes } from '@/shared/utils/format-bytes';
import { rate } from '@/shared/utils/format-metrics';
import type { MetricPoint, MetricSeries } from '@quantum/contracts/modules/metric/domain';

/* The windows an app's overview offers, as Usage does. */
export const USAGE_WINDOWS = [
    { value: 15, label: '15 min' },
    { value: 60, label: '1 hour' },
    { value: 360, label: '6 hours' },
    { value: 1440, label: '24 hours' }
];

/* Slices asked for per window, whatever its length. */
export const USAGE_POINTS = 60;

export const percent = (value: number): string => `${rate(value)}%`;
export const perSecond = (bytes: number): string => `${formatBytes(bytes)}/s`;

/* "Now" is the last slice anything was sampled in: a slice still filling reads as nothing. */
export const latestPoint = (series: MetricSeries): MetricPoint | undefined => series.points.findLast((point) => point.samples > 0);

export const peakPoint = (series: MetricSeries): MetricPoint | undefined =>
    series.points.reduce<MetricPoint | undefined>((top, point) => (point.samples > 0 && (top === undefined || point.cpuPercent > top.cpuPercent) ? point : top), undefined);

/* Used memory against the limit, or nothing when the container reports none. */
export const memoryHint = (latest: MetricPoint | undefined): string =>
    latest === undefined || latest.memLimit === 0 ? 'No samples in this window' : `${percent((latest.memUsage / latest.memLimit) * 100)} of ${formatBytes(latest.memLimit)}`;
