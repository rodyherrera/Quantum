import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { appRoutes } from '@pollium/readable-react/app/mount';
import { session } from '@pollium/readable-react/session/session';
import { configure } from '@pollium/readable-react/app/config';
import { appOptions } from '@/app/options';
import { useTenantStore } from '@/shared/store/tenant';
import { capturedRequests, routeFetch } from '@/shared/tests/fetch-stub';
import { resetStores } from '@/shared/tests/store-reset';
import type { Root } from 'react-dom/client';

class SilentSocket{
    readyState = 0;
    onopen = null;
    onmessage = null;
    onclose = null;
    onerror = null;
    send(){}
    close(){}
    addEventListener(){}
    removeEventListener(){}
}

const ORGANIZATION = { id: 3, name: 'Acme', slug: 'acme', isPersonal: false, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };

let container: HTMLDivElement | undefined;
let root: Root | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

/* Pages load on demand, so a page shows once its module has been fetched and the act that follows has run. */
const shows = (text: string) => vi.waitFor(async () => {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(container?.textContent).toContain(text);
}, { timeout: 25_000 });

const open = async (path: string) => {
    const memory = createMemoryRouter(appRoutes(appOptions), { initialEntries: [path] });
    router = memory;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => { root?.render(<RouterProvider router={memory} />); });
    for(let i = 0; i < 20; i += 1) await act(async () => undefined);
};

// The app's own settings, as mount gives them, with the api the fetch stub answers for.
beforeEach(() => configure({ ...appOptions, apiUrl: 'http://localhost' }));

afterEach(async () => {
    await act(async () => { root?.unmount(); });
    container?.remove();
    capturedRequests.length = 0;
    resetStores();
});

describe('the dashboard shell', () => {
    it('sends a guest to sign in, and remembers where they were going', async () => {
        vi.stubGlobal('WebSocket', SilentSocket);
        routeFetch({});
        await open('/projects');

        expect(router?.state.location.pathname).toBe('/sign-in');
        expect(router?.state.location.search).toBe('?next=%2Fprojects');
    });

    it('sends a user without an organization to create one first', async () => {
        vi.stubGlobal('WebSocket', SilentSocket);
        session.start('token');
        routeFetch({ 'GET /organization': [200, { data: [] }] });
        await open('/projects');

        expect(router?.state.location.pathname).toBe('/onboarding');
        await shows('Create an organization');
    });

    it('opens the page for a user with an organization, and picks it for every call', async () => {
        vi.stubGlobal('WebSocket', SilentSocket);
        session.start('token');
        routeFetch({
            'GET /organization': [200, { data: [ORGANIZATION] }],
            'GET /project/organization/3': [200, { data: [] }]
        });
        await open('/projects');

        expect(router?.state.location.pathname).toBe('/projects');
        expect(useTenantStore.getState().currentOrganizationId).toBe(3);
        await shows('No projects yet');

        const projects = capturedRequests.find((request) => new URL(request.url).pathname === '/project/organization/3');
        expect(projects?.headers.get('x-organization-id')).toBe('3');
    }, 30_000);
});
