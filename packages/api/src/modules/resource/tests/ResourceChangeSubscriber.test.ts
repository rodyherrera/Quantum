import { eventBus } from '@pollium/readable/events/EventBus';
import { beforeEach, describe, expect, it } from 'vitest';
import { flushEvents, useApp } from '@tests/harness';
import { seed } from '@tests/Seed';
import Database from '@/modules/database/models/Database';
import Metric from '@/modules/metric/models/Metric';
import { DatabaseEngine } from '@quantum/contracts/modules/database/domain';
import type { ResourceChangedPayload } from '../contracts/types/events';

useApp();

const changes: ResourceChangedPayload[] = [];
eventBus.subscribe('resource.changed', (payload) => { changes.push(payload as ResourceChangedPayload); });

beforeEach(() => {
    changes.length = 0;
});

const databaseIn = (organizationId: number) => Database.create({
    name: 'realtime', engine: DatabaseEngine.Postgres, version: '16', organizationId, backups: []
}).save();

describe('ResourceChangeSubscriber', () => {
    it('announces an insert with the row\'s organization', async () => {
        const { org } = await seed.orgContext();
        changes.length = 0;

        const database = await databaseIn(org.id);
        await flushEvents();

        expect(changes).toEqual([{ entity: 'Database', action: 'created', organizationId: org.id }]);
        expect(database.id).toBeGreaterThan(0);
    });

    it('announces an update and a remove', async () => {
        const { org } = await seed.orgContext();
        const database = await databaseIn(org.id);
        await flushEvents();
        changes.length = 0;

        database.name = 'renamed';
        await database.save();
        await flushEvents();
        expect(changes).toEqual([{ entity: 'Database', action: 'updated', organizationId: org.id }]);

        changes.length = 0;
        await database.remove();
        await flushEvents();
        expect(changes).toEqual([{ entity: 'Database', action: 'removed', organizationId: org.id }]);
    });

    it('stays silent for metric samples', async () => {
        const { org } = await seed.orgContext();
        changes.length = 0;

        await Metric.create({
            organizationId: org.id, containerId: null, repositoryId: null, userId: null, nodeId: 'local',
            cpuPercent: 1, memUsage: 1, memLimit: 1, memPercent: 1, netRx: 0, netTx: 0, blkRead: 0, blkWrite: 0, pids: 1,
            ts: new Date()
        }).save();
        await flushEvents();

        expect(changes).toEqual([]);
    });

    it('stays silent for a row that carries no organization', async () => {
        await seed.user();
        await flushEvents();

        expect(changes).toEqual([]);
    });
});
