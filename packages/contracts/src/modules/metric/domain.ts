import type { BaseEntity } from '../../shared/base';

export interface Metric extends BaseEntity{
    organizationId: number | null;
    containerId: number | null;
    repositoryId: number | null;
    projectId: number | null;
    userId: number | null;
    nodeId: string;
    cpuPercent: number;
    memUsage: number;
    memLimit: number;
    memPercent: number;
    netRx: number;
    netTx: number;
    blkRead: number;
    blkWrite: number;
    pids: number;
    ts: string;
}

export type MonitoredContainerKind = 'repository' | 'database' | 'stack' | 'workspace';

export interface MonitoredContainer{
    containerId: number;
    kind: MonitoredContainerKind;
    app: string;
    service: string | null;
}

/* One slice of a window: averages for the gauges, per-second rates for the counters. */
export interface MetricPoint{
    ts: string;
    cpuPercent: number;
    memUsage: number;
    memLimit: number;
    rxRate: number;
    txRate: number;
    pids: number;
    /* How many samples fell in the slice; none means the container reported nothing then. */
    samples: number;
}

/* A container's usage over a window, cut into even slices; received and sent are the window's totals. */
export interface MetricSeries{
    points: MetricPoint[];
    received: number;
    sent: number;
}

/* What one service of a stack uses: its latest slice of the window, and what it moved over all of it. */
export interface StackServiceUsage{
    service: string;
    kind: 'app' | 'database';
    /* Null when the service reported nothing in the window. */
    cpuPercent: number | null;
    memUsage: number | null;
    received: number;
    sent: number;
}

/* A stack's usage as one, slice by slice, with each service's share beside it. */
export interface StackMetricSeries extends MetricSeries{
    services: StackServiceUsage[];
}
