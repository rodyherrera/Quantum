import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DatabaseOverview from '@/modules/database/pages/protected/Databases/[databaseId]/Overview';
import { capturedRequests, resetFetchStub, routeFetch } from '@/shared/tests/fetch-stub';
import { resetStores } from '@/shared/tests/store-reset';
import { DatabaseEngine, DatabaseStatus } from '@quantum/contracts/modules/database/domain';
import type { Root } from 'react-dom/client';
import type { Database } from '@quantum/contracts/modules/database/domain';
import type { MetricSeries } from '@quantum/contracts/modules/metric/domain';

const DATABASE: Database = {
    id: 9, name: 'orders', engine: DatabaseEngine.Postgres, version: '16-alpine', organizationId: 3, projectId: 7, userId: 1,
    nodeId: 'local', status: DatabaseStatus.Running, containerId: 41, address: { ip: '10.9.0.7', hostname: 'orders' },
    backups: [
        { id: 'b1', path: '/backups/b1.dump', sizeBytes: 2048, createdAt: '2026-11-01T10:00:00.000Z' },
        { id: 'b2', path: '/backups/b2.dump', sizeBytes: 4096, createdAt: '2026-12-01T10:00:00.000Z' }
    ],
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
};

const SERIES: MetricSeries = {
    points: [{ ts: '2026-12-04T10:00:00.000Z', cpuPercent: 3.5, memUsage: 64 * 1024 * 1024, memLimit: 1024 * 1024 * 1024, rxRate: 10, txRate: 20, pids: 7, samples: 3 }],
    received: 1024,
    sent: 2048
};

vi.mock('react-router-dom', async (importOriginal) => ({
    ...await importOriginal<typeof import('react-router-dom')>(),
    useOutletContext: () => DATABASE
}));

let container: HTMLDivElement | undefined;
let root: Root | undefined;

const settle = async (rounds = 8) => {
    for(let i = 0; i < rounds; i += 1) await act(async () => undefined);
};

afterEach(async () => {
    await act(async () => { root?.unmount(); });
    container?.remove();
    resetStores();
    resetFetchStub();
});

describe('database overview', () => {
    it('charts its container and lists its backups newest first, with its connection string beside', async () => {
        routeFetch({
            'GET /metric/database/9': [200, { data: SERIES }],
            'GET /database/9/connection-string': [200, { data: { connectionString: 'postgres://u:p@orders:5432/orders' } }]
        });

        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => { root?.render(<MemoryRouter><DatabaseOverview /></MemoryRouter>); });
        await settle();

        expect(capturedRequests.some((request) => request.url.includes('/metric/database/9?minutes=60'))).toBe(true);

        const text = container.textContent ?? '';
        expect(text).toContain('PostgreSQL 16-alpine');
        expect(text).toContain('CPU3.5%');
        expect(text).toContain('10.9.0.7');
        expect(text).toContain('Connection string');
        expect(text.indexOf('4.0 KB')).toBeLessThan(text.indexOf('2.0 KB', text.indexOf('Backups')));
        expect(container.querySelectorAll('button')).not.toHaveLength(0);
        expect([...container.querySelectorAll('button')].filter((button) => button.textContent === 'Restore')).toHaveLength(2);
    });

    it('leaves the connection string out for someone who may not read it', async () => {
        routeFetch({
            'GET /metric/database/9': [200, { data: SERIES }],
            'GET /database/9/connection-string': [403, { error: 'Organization::Forbidden' }]
        });

        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => { root?.render(<MemoryRouter><DatabaseOverview /></MemoryRouter>); });
        await settle();

        expect(container.textContent).not.toContain('Connection string');
        expect(container.textContent).toContain('Backups');
    });
});
