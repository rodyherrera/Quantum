import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import InstallOverview from '@/modules/template/pages/protected/Installs/[installId]/Overview';
import { capturedRequests, resetFetchStub, routeFetch } from '@/shared/tests/fetch-stub';
import { resetStores } from '@/shared/tests/store-reset';
import { TemplateInstallStatus } from '@quantum/contracts/modules/template/domain';
import type { Root } from 'react-dom/client';
import type { StackMetricSeries } from '@quantum/contracts/modules/metric/domain';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

const INSTALL: TemplateInstall = {
    id: 4, templateId: null, compose: null, name: 'pollium', organizationId: 3, projectId: 7, userId: 1,
    nodeId: 'local', status: TemplateInstallStatus.Running, networkId: 2, environment: {}, source: null,
    services: [
        { name: 'web', kind: 'app', image: 'ghcr.io/pollium/web:main', containerId: 31, address: null, ports: [{ internalPort: 3000, externalPort: 20001, protocol: 'tcp' }] },
        { name: 'redis', kind: 'database', image: 'redis:7', containerId: 32, address: null, ports: [] }
    ],
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z'
};

const SERIES: StackMetricSeries = {
    points: [
        { ts: '2026-01-01T10:00:00.000Z', cpuPercent: 12, memUsage: 300 * 1024 * 1024, memLimit: 2048 * 1024 * 1024, rxRate: 100, txRate: 50, pids: 9, samples: 4 },
        { ts: '2026-01-01T10:01:00.000Z', cpuPercent: 30, memUsage: 320 * 1024 * 1024, memLimit: 2048 * 1024 * 1024, rxRate: 200, txRate: 80, pids: 9, samples: 4 },
        { ts: '2026-01-01T10:02:00.000Z', cpuPercent: 0, memUsage: 0, memLimit: 0, rxRate: 0, txRate: 0, pids: 0, samples: 0 }
    ],
    received: 4096,
    sent: 2048,
    services: [
        { service: 'redis', kind: 'database', cpuPercent: 2, memUsage: 20 * 1024 * 1024, received: 1024, sent: 512 },
        { service: 'web', kind: 'app', cpuPercent: 28, memUsage: 300 * 1024 * 1024, received: 3072, sent: 1536 }
    ]
};

vi.mock('react-router-dom', async (importOriginal) => ({
    ...await importOriginal<typeof import('react-router-dom')>(),
    useOutletContext: () => INSTALL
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

describe('stack overview', () => {
    it('reads the stack as one app, now being its last sampled slice, and lists each service busiest first', async () => {
        routeFetch({ 'GET /metric/install/4': [200, { data: SERIES }] });

        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => { root?.render(<MemoryRouter><InstallOverview /></MemoryRouter>); });
        await settle();

        const asked = capturedRequests.map((request) => request.url).find((url) => url.includes('/metric/install/4'));
        expect(asked).toContain('minutes=60');

        const rows = [...container.querySelectorAll('a[aria-label^="Chart "]')].map((link) => link.parentElement?.textContent ?? '');
        expect(rows).toHaveLength(2);
        expect(rows[0]).toContain('web');
        expect(rows[0]).toContain('28%');
        expect(rows[1]).toContain('redis');

        const text = container.textContent ?? '';
        expect(text).toContain('2 services · 1 published');
        expect(text).toContain('CPU30%');
        expect(text).toContain('Memory320.0 MB');
        expect(container.querySelector('a[href="/installs/4/logs?service=web"]')).not.toBeNull();
    });

    it('charts one service alone when the address names it, and its row takes the whole stack back', async () => {
        routeFetch({ 'GET /metric/install/4': [200, { data: SERIES }] });

        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => { root?.render(<MemoryRouter initialEntries={['/installs/4/overview?service=redis']}><InstallOverview /></MemoryRouter>); });
        await settle();

        const asked = capturedRequests.map((request) => new URL(request.url)).find((url) => url.pathname === '/metric/install/4');
        expect(asked?.searchParams.get('service')).toBe('redis');
        expect(container.querySelector('a[aria-label="Chart the whole stack"]')?.parentElement?.textContent).toContain('redis');
        expect(container.querySelector('a[aria-label="Chart web on its own"]')).not.toBeNull();
    });

    it('charts the whole stack when the address names a service it does not have', async () => {
        routeFetch({ 'GET /metric/install/4': [200, { data: SERIES }] });

        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        await act(async () => { root?.render(<MemoryRouter initialEntries={['/installs/4/overview?service=cron']}><InstallOverview /></MemoryRouter>); });
        await settle();

        const asked = capturedRequests.map((request) => new URL(request.url)).find((url) => url.pathname === '/metric/install/4');
        expect(asked?.searchParams.has('service')).toBe(false);
    });
});
