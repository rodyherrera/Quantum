import { MetricErrors } from '@quantum/contracts/modules/metric/errors';
import { In, MoreThanOrEqual } from 'typeorm';
import { assertOrg } from '@/shared/tenancy';
import Metric from '../models/Metric';
import DockerContainer from '@/modules/docker/models/DockerContainer';
import Repository from '@/modules/repository/models/Repository';
import Database from '@/modules/database/models/Database';
import TemplateInstall from '@/modules/template/models/TemplateInstall';
import Codespace from '@/modules/codespace/models/Codespace';
import type { FindOptionsWhere } from 'typeorm';
import type { Tenant } from '@/modules/organization/contracts/types/fastify';
import { addSlices, bucketSeries, latestSlice, sliceSamples, toSeries } from './bucketSeries';
import type { SeriesSample, SeriesWindow } from './bucketSeries';
import type { MetricSeries, MonitoredContainer, MonitoredContainerKind, StackMetricSeries } from '@quantum/contracts/modules/metric/domain';

const MAX_WINDOW = 1000;
const DEFAULT_LIMIT = 200;
const DEFAULT_MINUTES = 60;
const SERIES_MAX_MINUTES = 1440;
const DEFAULT_POINTS = 60;
const MAX_POINTS = 120;

const clamp = (value: number | undefined, fallback: number, max: number): number => Math.min(Math.max(Math.trunc(Number(value) || fallback), 1), max);

/* The window a series covers, ending now: an hour in 60 slices unless asked otherwise. */
const seriesWindow = (rawMinutes: number | undefined, rawPoints: number | undefined): SeriesWindow => {
    const minutes = clamp(rawMinutes, DEFAULT_MINUTES, SERIES_MAX_MINUTES);
    const until = Date.now();
    return { since: until - minutes * 60 * 1000, until, points: clamp(rawPoints, DEFAULT_POINTS, MAX_POINTS) };
};

const KIND_ORDER: Record<MonitoredContainerKind, number> = { repository: 0, database: 1, stack: 2, workspace: 3 };

type Owner = Omit<MonitoredContainer, 'containerId'>;

const byKindThenName = (a: MonitoredContainer, b: MonitoredContainer): number =>
    KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
    || a.app.localeCompare(b.app)
    || (a.service ?? '').localeCompare(b.service ?? '');

export default class MetricService{
    async containers(tenant: Tenant): Promise<MonitoredContainer[]>{
        const organizationIds = tenant.organizationId !== null ? [tenant.organizationId] : tenant.organizationIds;
        if(organizationIds.length === 0) return [];

        const where = { organizationId: In(organizationIds) };
        // Only the names and container ids: an install's compose text and spec are not read for a label.
        const [containers, repositories, databases, installs, codespaces] = await Promise.all([
            DockerContainer.find({ where, select: { id: true, repositoryId: true } }),
            Repository.find({ where, select: { id: true, name: true, alias: true } }),
            Database.find({ where, select: { id: true, name: true, containerId: true } }),
            TemplateInstall.find({ where, select: { id: true, name: true, services: true } }),
            Codespace.find({ where, select: { id: true, name: true, containerId: true } })
        ]);

        const repositoriesById = new Map(repositories.map((repository) => [repository.id, repository]));
        const owners = new Map<number, Owner>();
        for(const database of databases){
            if(database.containerId !== null) owners.set(database.containerId, { kind: 'database', app: database.name, service: null });
        }
        for(const codespace of codespaces){
            if(codespace.containerId !== null) owners.set(codespace.containerId, { kind: 'workspace', app: codespace.name, service: null });
        }
        for(const install of installs){
            for(const service of install.services){
                if(service.containerId !== null) owners.set(service.containerId, { kind: 'stack', app: install.name, service: service.name });
            }
        }

        return containers
            .flatMap((container): MonitoredContainer[] => {
                const repository = container.repositoryId === null ? undefined : repositoriesById.get(container.repositoryId);
                const owner: Owner | undefined = repository === undefined
                    ? owners.get(container.id)
                    : { kind: 'repository', app: repository.name !== '' ? repository.name : repository.alias, service: null };
                return owner === undefined ? [] : [{ containerId: container.id, ...owner }];
            })
            .sort(byKindThenName);
    }

    async byContainer(tenant: Tenant, containerId: number, limit: number | undefined, minutes: number | undefined): Promise<Metric[]>{
        const container = await DockerContainer.findOneBy({ id: containerId });
        if(!container) throw MetricErrors.NotFound();
        assertOrg(tenant, container.organizationId, MetricErrors.Forbidden);
        return this.#window({ containerId }, limit, minutes);
    }

    /* A repository's usage over a window, already cut into slices, so a day costs the browser 60 points and not thousands of samples. */
    async byRepository(repository: Repository, rawMinutes: number | undefined, rawPoints: number | undefined): Promise<MetricSeries>{
        const window = seriesWindow(rawMinutes, rawPoints);
        const container = await DockerContainer.findOneBy({ repositoryId: repository.id });
        if(container === null) return { points: [], received: 0, sent: 0 };

        const samples = await this.#samples([container.id], window);
        return bucketSeries(samples.get(container.id) ?? [], window);
    }

    /*
     * A stack's usage over a window: every service cut into the same slices and added up, so the
     * stack reads as one app, next to what each service uses on its own.
     */
    async byInstall(install: TemplateInstall, rawMinutes: number | undefined, rawPoints: number | undefined): Promise<StackMetricSeries>{
        const window = seriesWindow(rawMinutes, rawPoints);
        const containerIds = install.services.flatMap((service) => (service.containerId === null ? [] : [service.containerId]));
        const samples = await this.#samples(containerIds, window);

        const sliced = install.services.map((service) => ({
            service,
            slices: sliceSamples(service.containerId === null ? [] : samples.get(service.containerId) ?? [], window)
        }));

        return {
            ...toSeries(addSlices(sliced.map((entry) => entry.slices), window.points), window),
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

    async #window(where: FindOptionsWhere<Metric>, rawLimit: number | undefined, rawMinutes: number | undefined): Promise<Metric[]>{
        const limit = Math.min(Number(rawLimit) || DEFAULT_LIMIT, MAX_WINDOW);
        const since = new Date(Date.now() - (Number(rawMinutes) || DEFAULT_MINUTES) * 60 * 1000);
        return Metric.find({
            where: { ...where, ts: MoreThanOrEqual(since) },
            order: { ts: 'DESC' },
            take: limit
        });
    }
}
