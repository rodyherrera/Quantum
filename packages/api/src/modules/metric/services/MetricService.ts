import { MetricErrors } from '@quantum/contracts/modules/metric/errors';
import { In, MoreThanOrEqual } from 'typeorm';
import Metric from '../models/Metric';
import DockerContainer from '@/modules/docker/models/DockerContainer';
import type Repository from '@/modules/repository/models/Repository';
import type Database from '@/modules/database/models/Database';
import type TemplateInstall from '@/modules/template/models/TemplateInstall';
import { addSlices, bucketSeries, latestSlice, sliceSamples, toSeries } from './bucketSeries';
import type { SeriesSample, SeriesWindow } from './bucketSeries';
import type { MetricSeries, StackMetricSeries } from '@quantum/contracts/modules/metric/domain';

const DEFAULT_MINUTES = 60;
const SERIES_MAX_MINUTES = 1440;
const DEFAULT_POINTS = 60;
const MAX_POINTS = 120;

const EMPTY: MetricSeries = { points: [], received: 0, sent: 0 };

const clamp = (value: number | undefined, fallback: number, max: number): number => Math.min(Math.max(Math.trunc(Number(value) || fallback), 1), max);

/* The window a series covers, ending now: an hour in 60 slices unless asked otherwise. */
const seriesWindow = (rawMinutes: number | undefined, rawPoints: number | undefined): SeriesWindow => {
    const minutes = clamp(rawMinutes, DEFAULT_MINUTES, SERIES_MAX_MINUTES);
    const until = Date.now();
    return { since: until - minutes * 60 * 1000, until, points: clamp(rawPoints, DEFAULT_POINTS, MAX_POINTS) };
};

/*
 * The usage an app's Overview charts. Every series comes already cut into slices of its window, so
 * a day costs the browser 60 points and not thousands of samples.
 */
export default class MetricService{
    async byRepository(repository: Repository, rawMinutes: number | undefined, rawPoints: number | undefined): Promise<MetricSeries>{
        const container = await DockerContainer.findOneBy({ repositoryId: repository.id });
        return this.#series(container?.id ?? null, seriesWindow(rawMinutes, rawPoints));
    }

    async byDatabase(database: Database, rawMinutes: number | undefined, rawPoints: number | undefined): Promise<MetricSeries>{
        return this.#series(database.containerId, seriesWindow(rawMinutes, rawPoints));
    }

    /*
     * A stack's usage over a window: every service cut into the same slices and added up, so the
     * stack reads as one app, or one service on its own when asked; next to that, what each service
     * uses either way.
     */
    async byInstall(install: TemplateInstall, rawMinutes: number | undefined, rawPoints: number | undefined, only?: string): Promise<StackMetricSeries>{
        if(only !== undefined && !install.services.some((service) => service.name === only)) throw MetricErrors.NotFound('Service');

        const window = seriesWindow(rawMinutes, rawPoints);
        const containerIds = install.services.flatMap((service) => (service.containerId === null ? [] : [service.containerId]));
        const samples = await this.#samples(containerIds, window);

        const sliced = install.services.map((service) => ({
            service,
            slices: sliceSamples(service.containerId === null ? [] : samples.get(service.containerId) ?? [], window)
        }));
        const charted = only === undefined
            ? addSlices(sliced.map((entry) => entry.slices), window.points)
            : sliced.find((entry) => entry.service.name === only)!.slices;

        return {
            ...toSeries(charted, window),
            services: sliced.map(({ service, slices }) => {
                const latest = latestSlice(slices);
                return {
                    service: service.name,
                    kind: service.kind,
                    cpuPercent: latest?.cpu ?? null,
                    memUsage: latest?.memory ?? null,
                    received: slices.received,
                    sent: slices.sent
                };
            })
        };
    }

    async #series(containerId: number | null, window: SeriesWindow): Promise<MetricSeries>{
        if(containerId === null) return EMPTY;
        const samples = await this.#samples([containerId], window);
        return bucketSeries(samples.get(containerId) ?? [], window);
    }

    /* The samples of a window per container, oldest first, with only the columns a series reads. */
    async #samples(containerIds: number[], { since }: SeriesWindow): Promise<Map<number, SeriesSample[]>>{
        const byContainer = new Map<number, SeriesSample[]>();
        if(containerIds.length === 0) return byContainer;

        const rows = await Metric.find({
            select: { containerId: true, ts: true, cpuPercent: true, memUsage: true, memLimit: true, netRx: true, netTx: true, pids: true },
            where: { containerId: In(containerIds), ts: MoreThanOrEqual(new Date(since)) },
            order: { ts: 'ASC' }
        });
        for(const row of rows){
            if(row.containerId === null) continue;
            const own = byContainer.get(row.containerId);
            if(own === undefined) byContainer.set(row.containerId, [row]);
            else own.push(row);
        }
        return byContainer;
    }
}
