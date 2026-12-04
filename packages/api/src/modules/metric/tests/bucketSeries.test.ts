import { describe, expect, it } from 'vitest';
import { addSlices, bucketSeries, latestSlice, sliceSamples, toSeries } from '../services/bucketSeries';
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

describe('addSlices', () => {
    const window = { since: 0, until: 60_000, points: 6 };

    it('adds the containers of a stack slice by slice, each averaged first', () => {
        const api = sliceSamples([sample(1, { cpuPercent: 10, memUsage: 100, memLimit: 1_000 }), sample(5, { cpuPercent: 30, memUsage: 300, memLimit: 1_000 })], window);
        const db = sliceSamples([sample(2, { cpuPercent: 5, memUsage: 50, memLimit: 1_000, netRx: 0 }), sample(12, { netRx: 600, memLimit: 1_000 })], window);

        const series = toSeries(addSlices([api, db], window.points), window);

        expect(series.points[0]).toMatchObject({ cpuPercent: 25, memUsage: 250, memLimit: 1_000, samples: 3 });
        expect(series.received).toBe(600);
        expect(series.points[1]!.rxRate).toBe(60);
    });

    it('lines a service that started late up with the others, and starts at the first sample of any', () => {
        const early = sliceSamples([sample(15, { cpuPercent: 10 })], window);
        const late = sliceSamples([sample(45, { cpuPercent: 40 })], window);

        const series = toSeries(addSlices([early, late], window.points), window);

        expect(series.points.map((point) => point.cpuPercent)).toEqual([10, 0, 0, 40, 0]);
    });

    it('counts a container that has not reported in the slice still filling with its slice before', () => {
        const reported = sliceSamples([sample(45, { cpuPercent: 10, memUsage: 100 }), sample(55, { cpuPercent: 12, memUsage: 120 })], window);
        const behind = sliceSamples([sample(45, { cpuPercent: 30, memUsage: 300 })], window);

        const series = toSeries(addSlices([reported, behind], window.points), window);

        expect(series.points.at(-1)).toMatchObject({ cpuPercent: 42, memUsage: 420, samples: 1 });
    });

    it('leaves a slice before the last as it was, so a stopped container still shows as a gap', () => {
        const running = sliceSamples([sample(5, { cpuPercent: 10 }), sample(15, { cpuPercent: 10 }), sample(55, { cpuPercent: 10 })], window);
        const stopped = sliceSamples([sample(5, { cpuPercent: 20 })], window);

        const series = toSeries(addSlices([running, stopped], window.points), window);

        expect(series.points.map((point) => point.cpuPercent)).toEqual([30, 10, 0, 0, 0, 10]);
    });

    it('reads now as the last slice with a sample', () => {
        const sliced = sliceSamples([sample(5, { cpuPercent: 10 }), sample(35, { cpuPercent: 20 })], window);

        expect(latestSlice(sliced)?.cpu).toBe(20);
        expect(latestSlice(sliceSamples([], window))).toBeUndefined();
    });
});
