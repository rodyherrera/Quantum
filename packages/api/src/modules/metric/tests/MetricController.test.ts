import { describe, expect, it } from 'vitest';
import { useApp } from '@tests/harness';
import { request, expectError } from '@tests/request';
import { seed } from '@tests/Seed';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import { DatabaseEngine } from '@quantum/contracts/modules/database/domain';
import Metric from '../models/Metric';
import DockerContainer from '@/modules/docker/models/DockerContainer';
import Repository from '@/modules/repository/models/Repository';
import Database from '@/modules/database/models/Database';
import TemplateInstall from '@/modules/template/models/TemplateInstall';
import type { DeepPartial } from 'typeorm';

const ctx = useApp();

let sequence = 0;

const seedContainer = async (organizationId: number, userId: number, attributes: DeepPartial<DockerContainer> = {}): Promise<DockerContainer> => {
    sequence += 1;
    return Object.assign(DockerContainer.create(), {
        name: `container-${sequence}`,
        dockerContainerName: '',
        command: null,
        userId,
        organizationId,
        networkId: 1,
        imageId: 1,
        isRepositoryContainer: false
    }, attributes).save();
};

const seedMetric = async (attributes: DeepPartial<Metric>): Promise<Metric> => {
    return Object.assign(Metric.create(), {
        cpuPercent: 12.5,
        memUsage: 1024,
        memLimit: 4096,
        memPercent: 25,
        netRx: 100,
        netTx: 50,
        blkRead: 0,
        blkWrite: 0,
        pids: 3,
        ts: new Date()
    }, attributes).save();
};

describe('metric series of a repository', () => {
    const seedRepository = async (organizationId: number, userId: number, projectId: number): Promise<Repository> => {
        sequence += 1;
        return Repository.create({
            name: `shop-${sequence}`, alias: `shop-${sequence}`, url: 'https://github.test/shop', userId, organizationId, projectId
        }).save();
    };

    it('cuts the window into slices with rates for the network', async () => {
        const { user, org, project } = await seed.orgContext();
        const repository = await seedRepository(org.id, user.id, project.id);
        const container = await seedContainer(org.id, user.id, { repositoryId: repository.id, isRepositoryContainer: true });
        const now = Date.now();
        await seedMetric({ organizationId: org.id, containerId: container.id, repositoryId: repository.id, ts: new Date(now - 50_000), cpuPercent: 10, netRx: 1_000, netTx: 0 });
        await seedMetric({ organizationId: org.id, containerId: container.id, repositoryId: repository.id, ts: new Date(now - 20_000), cpuPercent: 30, netRx: 4_000, netTx: 600 });
        await seedMetric({ organizationId: org.id, containerId: container.id, repositoryId: repository.id, ts: new Date(now - 2 * 60 * 60_000), cpuPercent: 99 });

        const res = await request(ctx.app, metricRoutes.byRepository, { as: user.id, params: { id: repository.id }, query: { minutes: 1, points: 2 } });

        expect(res.status).toBe(200);
        const series = res.data();
        expect(series.received).toBe(3_000);
        expect(series.sent).toBe(600);
        expect(series.points).toHaveLength(2);
        expect(series.points[0]!.cpuPercent).toBe(10);
        expect(series.points[1]!.cpuPercent).toBe(30);
        expect(series.points[1]!.rxRate).toBeCloseTo(3_000 / 30);
    });

    it('answers an empty series for a repository that never ran', async () => {
        const { user, org, project } = await seed.orgContext();
        const repository = await seedRepository(org.id, user.id, project.id);

        const res = await request(ctx.app, metricRoutes.byRepository, { as: user.id, params: { id: repository.id } });

        expect(res.status).toBe(200);
        expect(res.data()).toEqual({ points: [], received: 0, sent: 0 });
    });

    it('rejects a window longer than a day', async () => {
        const { user, org, project } = await seed.orgContext();
        const repository = await seedRepository(org.id, user.id, project.id);

        const res = await request(ctx.app, metricRoutes.byRepository, { as: user.id, params: { id: repository.id }, query: { minutes: 1441 } });

        expect(res.status).toBe(400);
    });

    it('forbids the series of a repository in a foreign organization', async () => {
        const owner = await seed.orgContext();
        const outsider = await seed.orgContext();
        const repository = await seedRepository(owner.org.id, owner.user.id, owner.project.id);

        const res = await request(ctx.app, metricRoutes.byRepository, { as: outsider.user.id, params: { id: repository.id } });

        expectError(res, 403, 'Repository::Forbidden');
    });
});

describe('metric series of a stack', () => {
    const seedInstall = async (organizationId: number, userId: number, projectId: number, services: { name: string; containerId: number | null }[]): Promise<TemplateInstall> => {
        sequence += 1;
        return TemplateInstall.create({
            name: `stack-${sequence}`, organizationId, projectId, userId,
            services: services.map(({ name, containerId }) => ({ name, kind: 'app' as const, image: `${name}:1`, containerId, ports: [], address: null }))
        }).save();
    };

    it('adds up its services and keeps what each one uses', async () => {
        const { user, org, project } = await seed.orgContext();
        const web = await seedContainer(org.id, user.id);
        const worker = await seedContainer(org.id, user.id);
        const install = await seedInstall(org.id, user.id, project.id, [
            { name: 'web', containerId: web.id },
            { name: 'worker', containerId: worker.id },
            { name: 'pending', containerId: null }
        ]);
        const now = Date.now();
        await seedMetric({ organizationId: org.id, containerId: web.id, ts: new Date(now - 20_000), cpuPercent: 10, memUsage: 100, netRx: 0, netTx: 0 });
        await seedMetric({ organizationId: org.id, containerId: web.id, ts: new Date(now - 10_000), cpuPercent: 20, memUsage: 300, netRx: 800, netTx: 200 });
        await seedMetric({ organizationId: org.id, containerId: worker.id, ts: new Date(now - 15_000), cpuPercent: 5, memUsage: 50, netRx: 0, netTx: 0 });

        const res = await request(ctx.app, metricRoutes.byInstall, { as: user.id, params: { id: install.id }, query: { minutes: 1, points: 1 } });

        expect(res.status).toBe(200);
        const series = res.data();
        expect(series.points).toHaveLength(1);
        expect(series.points[0]).toMatchObject({ cpuPercent: 20, memUsage: 250, samples: 3 });
        expect(series.received).toBe(800);
        expect(series.sent).toBe(200);
        expect(series.services).toEqual([
            { service: 'web', kind: 'app', cpuPercent: 15, memUsage: 200, received: 800, sent: 200 },
            { service: 'worker', kind: 'app', cpuPercent: 5, memUsage: 50, received: 0, sent: 0 },
            { service: 'pending', kind: 'app', cpuPercent: null, memUsage: null, received: 0, sent: 0 }
        ]);
    });

    it('charts one service on its own when asked, and still lists them all', async () => {
        const { user, org, project } = await seed.orgContext();
        const web = await seedContainer(org.id, user.id);
        const worker = await seedContainer(org.id, user.id);
        const install = await seedInstall(org.id, user.id, project.id, [{ name: 'web', containerId: web.id }, { name: 'worker', containerId: worker.id }]);
        const now = Date.now();
        await seedMetric({ organizationId: org.id, containerId: web.id, ts: new Date(now - 20_000), cpuPercent: 10 });
        await seedMetric({ organizationId: org.id, containerId: worker.id, ts: new Date(now - 15_000), cpuPercent: 5 });

        const res = await request(ctx.app, metricRoutes.byInstall, { as: user.id, params: { id: install.id }, query: { minutes: 1, points: 1, service: 'worker' } });
        const unknown = await request(ctx.app, metricRoutes.byInstall, { as: user.id, params: { id: install.id }, query: { service: 'cron' } });

        expect(res.status).toBe(200);
        expect(res.data().points[0]!.cpuPercent).toBe(5);
        expect(res.data().services.map((entry) => entry.service)).toEqual(['web', 'worker']);
        expectError(unknown, 404, 'Metric::NotFound:Service');
    });

    it('answers 404 for a stack of a foreign organization', async () => {
        const owner = await seed.orgContext();
        const outsider = await seed.orgContext();
        const install = await seedInstall(owner.org.id, owner.user.id, owner.project.id, []);

        const res = await request(ctx.app, metricRoutes.byInstall, { as: outsider.user.id, params: { id: install.id } });

        expectError(res, 404, 'TemplateInstall::NotFound');
    });
});

describe('metric series of a database', () => {
    const seedDatabase = async (organizationId: number, userId: number, projectId: number, containerId: number | null): Promise<Database> => {
        sequence += 1;
        return Database.create({
            name: `orders-${sequence}`, engine: DatabaseEngine.Postgres, organizationId, projectId, userId, containerId, backups: []
        }).save();
    };

    it('cuts the samples of its container into slices', async () => {
        const { user, org, project } = await seed.orgContext();
        const container = await seedContainer(org.id, user.id);
        const database = await seedDatabase(org.id, user.id, project.id, container.id);
        await seedMetric({ organizationId: org.id, containerId: container.id, ts: new Date(Date.now() - 20_000), cpuPercent: 7, memUsage: 512 });

        const res = await request(ctx.app, metricRoutes.byDatabase, { as: user.id, params: { id: database.id }, query: { minutes: 1, points: 2 } });

        expect(res.status).toBe(200);
        expect(res.data().points.at(-1)).toMatchObject({ cpuPercent: 7, memUsage: 512, samples: 1 });
    });

    it('answers an empty series for a database still being provisioned', async () => {
        const { user, org, project } = await seed.orgContext();
        const database = await seedDatabase(org.id, user.id, project.id, null);

        const res = await request(ctx.app, metricRoutes.byDatabase, { as: user.id, params: { id: database.id } });

        expect(res.data()).toEqual({ points: [], received: 0, sent: 0 });
    });

    it('forbids the series of a database in a foreign organization', async () => {
        const owner = await seed.orgContext();
        const outsider = await seed.orgContext();
        const database = await seedDatabase(owner.org.id, owner.user.id, owner.project.id, null);

        const res = await request(ctx.app, metricRoutes.byDatabase, { as: outsider.user.id, params: { id: database.id } });

        expectError(res, 403, 'Database::Forbidden');
    });
});
