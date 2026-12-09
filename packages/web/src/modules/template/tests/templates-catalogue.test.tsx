import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Templates from '@/modules/template/pages/protected/Templates';
import { useTenantStore } from '@/shared/store/tenant';
import { resetStores } from '@/shared/tests/store-reset';
import { capturedRequests, resetFetchStub, routeFetch } from '@/shared/tests/fetch-stub';
import { TemplateInstallStatus, TemplateSource } from '@quantum/contracts/modules/template/domain';
import type { Root } from 'react-dom/client';
import type { InputDef, Template, TemplateInstall } from '@quantum/contracts/modules/template/domain';

const template = (id: number, slug: string, app: string, services: string[], tags: string[], stars: number, inputsSchema: InputDef[] = []): Template => ({
    id, slug, name: slug, description: `${app} description`, icon: null, website: null, source: TemplateSource.Catalogue, organizationId: null,
    spec: { services: Object.fromEntries(services.map((service) => [service, { image: `${service}:1` }])) },
    inputsSchema,
    catalogue: { app, tags, stars, license: null, version: null, repository: null, listed: true, logo: null },
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z'
});

const TEMPLATES = [
    template(1, 'n8n', 'n8n', ['n8n'], ['Automation'], 212_000),
    template(2, 'n8n-postgres', 'n8n', ['n8n', 'postgres'], ['Automation'], 212_000, [{ key: 'postgres_password', label: 'Postgres password', type: 'secret', generate: 'password' }]),
    template(3, 'ghost', 'Ghost', ['ghost', 'mysql'], ['Blogging Platforms'], 56_000)
];

const INSTALL: TemplateInstall = {
    id: 9, templateId: 3, compose: null, name: 'blog', organizationId: 3, userId: 1, nodeId: 'local',
    status: TemplateInstallStatus.Running, networkId: 2, environment: {}, source: null, services: [],
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z'
};

let container: HTMLDivElement | undefined;
let root: Root | undefined;

const settle = async (rounds = 8) => {
    for(let i = 0; i < rounds; i += 1) await act(async () => undefined);
};

const render = async (path = '/templates') => {
    useTenantStore.getState().setOrganizationId(3);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
        root?.render(
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path='/templates' element={<Templates />} />
                    <Route path='/installs/:id/overview' element={<p>install overview</p>} />
                </Routes>
            </MemoryRouter>
        );
    });
    await settle();
};

const rowOf = (name: string): HTMLButtonElement => {
    const row = [...(container?.querySelectorAll('button') ?? [])].find((node) => node.querySelector('.font-medium')?.textContent === name);
    if(!row) throw new Error(`no ${name} row`);
    return row as HTMLButtonElement;
};

const click = async (node: Element) => {
    await act(async () => { (node as HTMLElement).click(); });
    await settle();
};

afterEach(async () => {
    await act(async () => { root?.unmount(); });
    container?.remove();
    resetStores();
    resetFetchStub();
});

describe('templates catalogue', () => {
    it('lists one row per app, marks what is installed, and installs the variant picked in the panel', async () => {
        routeFetch({
            'GET /template': [200, { data: TEMPLATES }],
            'GET /template/install': [200, { data: [INSTALL] }],
            'POST /template/install': [200, { data: { ...INSTALL, id: 12, templateId: 2, name: 'n8n' } }]
        });
        await render();

        expect(rowOf('n8n')).toBeDefined();
        expect(rowOf('ghost').querySelector('[aria-label="Installed"]')).not.toBeNull();
        expect(rowOf('n8n').querySelector('[aria-label="Installed"]')).toBeNull();
        expect(container?.querySelector('nav[aria-label="Categories"]')?.textContent).toContain('Installed1');

        await click(rowOf('n8n'));
        const panel = container?.querySelector('aside[aria-label="n8n"]');
        const radios = [...(panel?.querySelectorAll('[role="radio"]') ?? [])];
        expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['true', 'false']);

        await click(radios[1]!);
        expect(panel?.querySelector('[role="radio"][aria-checked="true"]')?.textContent).toContain('postgres');
        expect(panel?.querySelector('ul[aria-label="Generated"]')?.textContent).toBe('postgres_password');

        const install = [...(panel?.querySelectorAll('button') ?? [])].find((node) => node.textContent === 'Install');
        await click(install!);

        const sent = capturedRequests.find((request) => request.method === 'POST' && new URL(request.url).pathname === '/template/install');
        expect(await sent?.clone().json()).toEqual({ templateId: 2, name: 'n8n', inputs: {} });
        expect(container?.textContent).toContain('install overview');
    });

    it('opens the app named in the address, links its installs, and closes on Escape', async () => {
        routeFetch({
            'GET /template': [200, { data: TEMPLATES }],
            'GET /template/install': [200, { data: [INSTALL] }]
        });
        await render('/templates?app=ghost');

        const panel = container?.querySelector('aside[aria-label="ghost"]');
        expect(panel?.querySelector('a[href="/installs/9/overview"]')?.textContent).toContain('Running');
        expect(panel?.querySelector('[role="radiogroup"]')).toBeNull();

        await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
        await settle();
        expect(container?.querySelector('aside')).toBeNull();
    });

    it('narrows the list to a shelf', async () => {
        routeFetch({
            'GET /template': [200, { data: TEMPLATES }],
            'GET /template/install': [200, { data: [] }]
        });
        await render();

        const content = [...(container?.querySelectorAll('nav[aria-label="Categories"] button') ?? [])].find((node) => node.textContent?.startsWith('Content'));
        await click(content!);
        expect(() => rowOf('n8n')).toThrow();
        expect(rowOf('ghost')).toBeDefined();
    });
});
