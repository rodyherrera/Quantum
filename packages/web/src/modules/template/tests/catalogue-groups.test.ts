import { describe, expect, it } from 'vitest';
import { groupTemplates } from '@/modules/template/utils/catalogue-groups';
import { TemplateSource } from '@quantum/contracts/modules/template/domain';
import type { Template, TemplateCatalogue } from '@quantum/contracts/modules/template/domain';

let id = 0;
const template = (slug: string, catalogue: Partial<TemplateCatalogue> | null, services = 1, icon: string | null = null): Template => ({
    id: ++id,
    createdAt: '2026-12-04T00:00:00Z',
    updatedAt: '2026-12-04T00:00:00Z',
    name: slug,
    slug,
    description: null,
    icon,
    website: null,
    source: catalogue === null ? TemplateSource.Builtin : TemplateSource.Catalogue,
    organizationId: null,
    spec: { services: Object.fromEntries(Array.from({ length: services }, (_, index) => [`s${index}`, { image: 'x:1' }])) },
    inputsSchema: [],
    catalogue: catalogue === null ? null : { app: slug, tags: [], stars: 0, license: null, version: null, repository: null, listed: false, logo: null, ...catalogue }
});

describe('groupTemplates', () => {
    it('puts the variants of one app on one card, the plainest first', () => {
        const groups = groupTemplates([
            template('puppetflow-postgres', { app: 'puppetflow/puppetflow' }, 2),
            template('puppetflow', { app: 'puppetflow/puppetflow' }, 1),
            template('directus', null)
        ]);

        expect(groups).toHaveLength(2);
        const puppetflow = groups.find((group) => group.variants.length === 2)!;
        expect(puppetflow.name).toBe('puppetflow');
        expect(puppetflow.variants.map((variant) => variant.slug)).toEqual(['puppetflow', 'puppetflow-postgres']);
    });

    it('keeps Dokploy\'s logo beside the icon, for when the icon does not load', () => {
        const [group] = groupTemplates([template('kanboard', { logo: 'https://raw.example/kanboard.png' }, 1, 'https://cdn.example/kanboard.webp')]);

        expect(group).toMatchObject({ icon: 'https://cdn.example/kanboard.webp', logo: 'https://raw.example/kanboard.png' });
    });
});
