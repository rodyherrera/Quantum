import type { MetricPoint, MetricSeries } from '@quantum/contracts/modules/metric/domain';

export interface SeriesSample{
    ts: Date | string;
    cpuPercent: number;
    memUsage: number;
    memLimit: number;
    netRx: number;
    netTx: number;
    pids: number;
}

export interface SeriesWindow{
    since: number;
    until: number;
    points: number;
}

/* One slice of one or more containers: the gauges already averaged, the counters as bytes grown in it. */
export interface Slice{
    cpu: number;
    memory: number;
    limit: number;
    received: number;
    sent: number;
    pids: number;
    samples: number;
}

/* Every slice of a window, the empty ones included, so the slices of several containers line up. */
export interface Slices{
    slices: Slice[];
    received: number;
    sent: number;
}

const emptySlice = (): Slice => ({ cpu: 0, memory: 0, limit: 0, received: 0, sent: 0, pids: 0, samples: 0 });

/* A counter lower than the one before means the container started again and counts from zero. */
const grown = (current: number, previous: number): number => (current >= previous ? current - previous : current);

/*
 * Cuts the samples of one container, oldest first, into even slices. Gauges (CPU, memory) average
 * over their slice; the network counters only ever grow, so a slice gets what they grew by.
 */
export const sliceSamples = (samples: SeriesSample[], { since, until, points }: SeriesWindow): Slices => {
    const width = (until - since) / points;
    const slices = Array.from({ length: points }, emptySlice);
    let received = 0;
    let sent = 0;
    let previous: SeriesSample | undefined;

    for(const sample of samples){
        const at = new Date(sample.ts).getTime();
        const slice = slices[Math.min(points - 1, Math.max(0, Math.floor((at - since) / width)))]!;
        slice.cpu += sample.cpuPercent;
        slice.memory += sample.memUsage;
        slice.limit = Math.max(slice.limit, sample.memLimit);
        slice.pids = Math.max(slice.pids, sample.pids);
        slice.samples += 1;

        if(previous !== undefined){
            const rx = grown(sample.netRx, previous.netRx);
            const tx = grown(sample.netTx, previous.netTx);
            slice.received += rx;
            slice.sent += tx;
            received += rx;
            sent += tx;
        }
        previous = sample;
    }

    for(const slice of slices){
        if(slice.samples === 0) continue;
        slice.cpu /= slice.samples;
        slice.memory /= slice.samples;
    }

    return { slices, received, sent };
};

/*
 * The containers of a stack as one: CPU, memory, traffic and processes add up slice by slice. The
 * limit is the largest, since containers without one of their own all report the host's memory.
 *
 * The last slice is still filling. Once any container has reported in it, one that has not yet
 * counts with the gauges of its slice before, so the stack does not dip for the seconds a sampling
 * round takes to reach every container.
 */
export const addSlices = (all: Slices[], points: number): Slices => {
    const slices = Array.from({ length: points }, emptySlice);
    const filling = all.some((entry) => (entry.slices[points - 1]?.samples ?? 0) > 0);

    for(const { slices: own } of all){
        own.forEach((slice, index) => {
            const total = slices[index]!;
            const previous = own[index - 1];
            const gauges = filling && index === points - 1 && slice.samples === 0 && previous !== undefined ? previous : slice;
            total.cpu += gauges.cpu;
            total.memory += gauges.memory;
            total.limit = Math.max(total.limit, gauges.limit);
            total.pids += gauges.pids;
            total.received += slice.received;
            total.sent += slice.sent;
            total.samples += slice.samples;
        });
    }
    return {
        slices,
        received: all.reduce((sum, entry) => sum + entry.received, 0),
        sent: all.reduce((sum, entry) => sum + entry.sent, 0)
    };
};

/* The last slice anything was sampled in, which is what "now" reads as. */
export const latestSlice = ({ slices }: Slices): Slice | undefined => slices.findLast((slice) => slice.samples > 0);

/*
 * The slices as points, traffic as a per-second rate. The series starts at the first slice with a
 * sample, so a container younger than the window does not open on a run of empty bars; a gap after
 * that stays, as zeros.
 */
export const toSeries = ({ slices, received, sent }: Slices, { since, until, points }: SeriesWindow): MetricSeries => {
    const width = (until - since) / points;
    const seconds = width / 1000;
    const first = slices.findIndex((slice) => slice.samples > 0);
    const series: MetricPoint[] = first < 0 ? [] : slices.slice(first).map((slice, offset) => ({
        ts: new Date(since + (first + offset + 1) * width).toISOString(),
        cpuPercent: slice.cpu,
        memUsage: slice.memory,
        memLimit: slice.limit,
        rxRate: slice.received / seconds,
        txRate: slice.sent / seconds,
        pids: slice.pids,
        samples: slice.samples
    }));

    return { points: series, received, sent };
};

export const bucketSeries = (samples: SeriesSample[], window: SeriesWindow): MetricSeries => toSeries(sliceSamples(samples, window), window);
