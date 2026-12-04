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
