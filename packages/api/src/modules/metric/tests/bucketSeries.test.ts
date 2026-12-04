import { describe, expect, it } from 'vitest';
import { bucketSeries } from '../services/bucketSeries';
import type { SeriesSample } from '../services/bucketSeries';

const sample = (seconds: number, attributes: Partial<SeriesSample> = {}): SeriesSample => ({
    ts: new Date(seconds * 1000), cpuPercent: 0, memUsage: 0, memLimit: 0, netRx: 0, netTx: 0, pids: 0, ...attributes
});

describe('bucketSeries', () => {
    const window = { since: 0, until: 60_000, points: 6 };

    it('averages the gauges of a slice', () => {
        const series = bucketSeries([sample(1, { cpuPercent: 10, memUsage: 100 }), sample(5, { cpuPercent: 30, memUsage: 300 })], window);

        expect(series.points[0]).toMatchObject({ cpuPercent: 20, memUsage: 200 });
    });

    it('starts at the first slice with a sample and keeps later gaps as zeros', () => {
        const series = bucketSeries([sample(25, { cpuPercent: 40 }), sample(55, { cpuPercent: 60 })], window);

        expect(series.points.map((point) => point.cpuPercent)).toEqual([40, 0, 0, 60]);
        expect(series.points.map((point) => point.samples)).toEqual([1, 0, 0, 1]);
        expect(series.points.at(-1)!.ts).toBe(new Date(60_000).toISOString());
    });

    it('turns what the counters grew by into per-second rates and totals', () => {
        const series = bucketSeries([sample(1, { netRx: 1_000 }), sample(11, { netRx: 3_000, netTx: 500 })], window);

        expect(series.received).toBe(2_000);
        expect(series.sent).toBe(500);
        expect(series.points[1]!.rxRate).toBe(200);
    });

    it('counts from zero again after the container restarts', () => {
        const series = bucketSeries([sample(1, { netRx: 9_000 }), sample(11, { netRx: 400 })], window);

        expect(series.received).toBe(400);
    });

    it('answers no points for no samples', () => {
        expect(bucketSeries([], window)).toEqual({ points: [], received: 0, sent: 0 });
    });
});
