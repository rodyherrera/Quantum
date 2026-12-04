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

interface SeriesWindow{
    since: number;
    until: number;
    points: number;
}

interface Bucket{
    cpu: number;
    memory: number;
    limit: number;
    received: number;
    sent: number;
    pids: number;
    samples: number;
}

/* A counter lower than the one before means the container started again and counts from zero. */
const grown = (current: number, previous: number): number => (current >= previous ? current - previous : current);

/*
 * Cuts the samples of a window, oldest first, into even slices. Gauges (CPU, memory) average over
 * their slice; the network counters only ever grow, so a slice gets what they grew by, as a rate.
 * The series starts at the first slice with a sample, so a container younger than the window does
 * not open on a run of empty bars; a gap after that stays, as zeros.
 */
export const bucketSeries = (samples: SeriesSample[], { since, until, points }: SeriesWindow): MetricSeries => {
    const width = (until - since) / points;
    const buckets: Bucket[] = Array.from({ length: points }, () => ({ cpu: 0, memory: 0, limit: 0, received: 0, sent: 0, pids: 0, samples: 0 }));
    let received = 0;
    let sent = 0;
    let previous: SeriesSample | undefined;

    for(const sample of samples){
        const at = new Date(sample.ts).getTime();
        const bucket = buckets[Math.min(points - 1, Math.max(0, Math.floor((at - since) / width)))]!;
        bucket.cpu += sample.cpuPercent;
        bucket.memory += sample.memUsage;
        bucket.limit = Math.max(bucket.limit, sample.memLimit);
        bucket.pids = Math.max(bucket.pids, sample.pids);
        bucket.samples += 1;

        if(previous !== undefined){
            const rx = grown(sample.netRx, previous.netRx);
            const tx = grown(sample.netTx, previous.netTx);
            bucket.received += rx;
            bucket.sent += tx;
            received += rx;
            sent += tx;
        }
        previous = sample;
    }

    const first = buckets.findIndex((bucket) => bucket.samples > 0);
    const seconds = width / 1000;
    const series: MetricPoint[] = first < 0 ? [] : buckets.slice(first).map((bucket, offset) => ({
        ts: new Date(since + (first + offset + 1) * width).toISOString(),
        cpuPercent: bucket.samples === 0 ? 0 : bucket.cpu / bucket.samples,
        memUsage: bucket.samples === 0 ? 0 : bucket.memory / bucket.samples,
        memLimit: bucket.limit,
        rxRate: bucket.received / seconds,
        txRate: bucket.sent / seconds,
        pids: bucket.pids,
        samples: bucket.samples
    }));

    return { points: series, received, sent };
};
