import { describe, expect, it } from 'vitest';
import { useApp } from '@tests/harness';
import { seed } from '@tests/Seed';
import Template from '../models/Template';
import TemplateInstall from '../models/TemplateInstall';
import { writeCatalogue } from '../services/catalogue/syncCatalogue';
import { TemplateSource } from '@quantum/contracts/modules/template/domain';
import type { CatalogueEntry } from '../services/catalogue/syncCatalogue';

useApp();

let sequence = 0;
const slug = (name: string) => `${name}-${++sequence}`;

const entry = (name: string): CatalogueEntry => ({
    slug: name,
    name,
    description: `${name} does things.`,
    icon: null,
    website: null,
    spec: { services: { app: { image: `${name}:1`, kind: 'app' } } },
    inputsSchema: [],
    catalogue: { app: name, tags: [], stars: 0, license: null, version: null, repository: null, listed: false, logo: null }
});

const template = (name: string, source: TemplateSource) => Template.create({
    name, slug: name, description: null, icon: null, website: null, source, organizationId: null,
    spec: { services: { app: { image: `${name}:0`, kind: 'app' } } }, inputsSchema: [], catalogue: null
}).save();

describe('writeCatalogue', () => {
    it('writes new templates and updates the ones it made before', async () => {
        const fresh = slug('fresh');
        const known = slug('known');
        await template(known, TemplateSource.Catalogue);

        const result = await writeCatalogue([entry(fresh), entry(known)]);

        expect(result.imported).toBe(2);
        const updated = await Template.findOneByOrFail({ slug: known });
        expect(updated.spec.services.app!.image).toBe(`${known}:1`);
        expect((await Template.findOneByOrFail({ slug: fresh })).source).toBe(TemplateSource.Catalogue);
    });

    it('leaves a built-in or custom template with the same slug alone', async () => {
        const builtin = slug('builtin');
        await template(builtin, TemplateSource.Builtin);

        const result = await writeCatalogue([entry(builtin)]);

        expect(result.imported).toBe(0);
        expect((await Template.findOneByOrFail({ slug: builtin })).spec.services.app!.image).toBe(`${builtin}:0`);
    });

    it('removes a catalogue template the sources no longer give, unless an install reads it', async () => {
        const { user, org, project } = await seed.orgContext();
        const gone = await template(slug('gone'), TemplateSource.Catalogue);
        const used = await template(slug('used'), TemplateSource.Catalogue);
        await TemplateInstall.create({ name: 'kept', organizationId: org.id, projectId: project.id, userId: user.id, templateId: used.id, services: [] }).save();

        const result = await writeCatalogue([entry(slug('other'))]);

        expect(result.removed).toBeGreaterThanOrEqual(1);
        expect(await Template.findOneBy({ id: gone.id })).toBeNull();
        expect(await Template.findOneBy({ id: used.id })).not.toBeNull();
    });
});
