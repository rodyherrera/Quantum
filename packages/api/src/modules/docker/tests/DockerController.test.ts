import { describe, expect, it } from 'vitest';
import { useApp } from '@tests/harness';
import { request, expectError } from '@tests/request';
import { seed } from '@tests/Seed';
import { dockerRoutes } from '@quantum/contracts/modules/docker/routes';
import { DatabaseEngine } from '@quantum/contracts/modules/database/domain';
import Metric from '../../metric/models/Metric';
import Database from '../../database/models/Database';
import TemplateInstall from '../../template/models/TemplateInstall';
import type { OrgContext } from '@tests/Seed';

const ctx = useApp();

const SECOND = 1000;
const at = (seconds: number) => new Date(Date.now() - 60 * SECOND + seconds * SECOND);

const databaseOn = ({ user, org }: OrgContext, containerId: number, name = 'main-db') => Database.create({
    name, engine: DatabaseEngine.Postgres, version: '16', organizationId: org.id, userId: user.id, containerId, backups: []
}).save();

const stackOn = ({ user, org }: OrgContext, containerIds: number[]) => TemplateInstall.create({
    name: 'stack',
    organizationId: org.id,
    userId: user.id,
    nodeId: 'local',
    services: containerIds.map((containerId, index) => ({
        name: `service-${index}`, kind: 'app' as const, image: 'nginx', containerId, ports: [], address: null
    }))
}).save();

describe('docker usage', () => {
    it('adds up the traffic of each app', async () => {
        const context = await seed.orgContext();
        const database = await databaseOn(context, 9101);
        const base = { organizationId: context.org.id, containerId: 9101 };
        await Metric.create({ ...base, netRx: 100, netTx: 50, ts: at(0) }).save();
        await Metric.create({ ...base, netRx: 400, netTx: 250, ts: at(20) }).save();

        const res = await request(ctx.app, dockerRoutes.networkUsage, { as: context.user.id });

        expect(res.status).toBe(200);
        expect(res.data()).toEqual([{ kind: 'database', appId: database.id, name: 'main-db', incoming: 300, outgoing: 200 }]);
    });

    it('averages what an app uses, a stack as the sum of its services', async () => {
        const context = await seed.orgContext();
        const stack = await stackOn(context, [9201, 9202]);
        const base = { organizationId: context.org.id };
        for(const [seconds, cpu, memory] of [[0, 10, 1024], [20, 30, 2048]] as const){
            const ts = at(seconds);
            await Metric.create({ ...base, containerId: 9201, cpuPercent: cpu, memPercent: 20, memUsage: memory, ts }).save();
            await Metric.create({ ...base, containerId: 9202, cpuPercent: 5, memPercent: 10, memUsage: 512, ts }).save();
        }

        const res = await request(ctx.app, dockerRoutes.resourceUsage, { as: context.user.id });

        expect(res.status).toBe(200);
        expect(res.data()).toEqual([{ kind: 'install', appId: stack.id, name: 'stack', avgCpu: 25, avgMem: 30, maxMem: 2560 }]);
    });

    it('leaves out containers no app runs on', async () => {
        const context = await seed.orgContext();
        await Metric.create({ organizationId: context.org.id, containerId: 9301, cpuPercent: 50, ts: at(0) }).save();

        const network = await request(ctx.app, dockerRoutes.networkUsage, { as: context.user.id });
        const resources = await request(ctx.app, dockerRoutes.resourceUsage, { as: context.user.id });

        expect(network.data()).toEqual([]);
        expect(resources.data()).toEqual([]);
    });

    it('excludes metrics of foreign organizations', async () => {
        const context = await seed.orgContext();
        const foreign = await seed.orgContext();
        const database = await databaseOn(context, 9401);
        await databaseOn(foreign, 9402);
        await Metric.create({ organizationId: context.org.id, containerId: 9401, cpuPercent: 10, ts: at(0) }).save();
        await Metric.create({ organizationId: foreign.org.id, containerId: 9402, cpuPercent: 99, ts: at(0) }).save();

        const network = await request(ctx.app, dockerRoutes.networkUsage, { as: context.user.id });
        expect(network.status).toBe(200);
        expect(network.data().map((row) => row.appId)).toEqual([database.id]);

        const resources = await request(ctx.app, dockerRoutes.resourceUsage, { as: context.user.id });
        expect(resources.status).toBe(200);
        expect(resources.data().map((row) => row.appId)).toEqual([database.id]);
    });

    it('rejects unauthenticated usage requests', async () => {
        const res = await request(ctx.app, dockerRoutes.networkUsage);

        expectError(res, 401, 'Auth::Unauthorized');
    });
});
