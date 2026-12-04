import { In, Not } from 'typeorm';
import { logger } from '@pollium/readable/app/logger';
import Template from '../../models/Template';
import TemplateInstall from '../../models/TemplateInstall';
import { TemplateSource } from '@quantum/contracts/modules/template/domain';
import { convertBlueprint } from './blueprint';
import { cleanTags, indexAwesome, repositoryKey } from './awesome';
import { fetchRepository, readTarball } from './tarball';
import type { AwesomeIndex } from './awesome';
import type { BlueprintMeta } from './blueprint';
import type { InputDef, TemplateCatalogue, TemplateSpec } from '@quantum/contracts/modules/template/domain';

/* Dokploy's blueprints (MIT) install; awesome-selfhosted-data (CC BY-SA 3.0) describes the apps. */
const DOKPLOY = { repository: 'Dokploy/templates', branch: 'canary' };
const AWESOME = { repository: 'awesome-selfhosted/awesome-selfhosted-data', branch: 'master' };

const BLUEPRINT_FILE = /^blueprints\/([^/]+)\/(docker-compose\.yml|template\.toml|meta\.json)$/;
const AWESOME_FILE = /^software\/[^/]+\.ya?ml$/;

export interface CatalogueEntry{
    slug: string;
    name: string;
    description: string | null;
    icon: string | null;
    website: string | null;
    spec: TemplateSpec;
    inputsSchema: InputDef[];
    catalogue: TemplateCatalogue;
}

export interface CatalogueBuild{
    entries: CatalogueEntry[];
    /* How many blueprints were left out, by why. */
    skipped: Record<string, number>;
}

/* Dokploy's own descriptions sell Dokploy in a sentence or two; those sentences go. */
const withoutDokploy = (text: string | undefined): string | null => {
    const kept = (text ?? '').split(/(?<=\.)\s+/).filter((sentence) => !/dokploy/i.test(sentence)).join(' ').trim();
    return kept === '' ? null : kept;
};

/* Every installable blueprint as a template, described by awesome-selfhosted where it lists the app. */
export const buildCatalogue = (files: Map<string, Buffer>, awesome: AwesomeIndex): CatalogueBuild => {
    const blueprints = new Map<string, Partial<Record<string, string>>>();
    for(const [path, content] of files){
        const match = BLUEPRINT_FILE.exec(path);
        if(!match) continue;
        const entry = blueprints.get(match[1]!) ?? {};
        entry[match[2]!] = content.toString('utf8');
        blueprints.set(match[1]!, entry);
    }

    const entries: CatalogueEntry[] = [];
    const skipped: Record<string, number> = {};
    const skip = (reason: string) => { skipped[reason] = (skipped[reason] ?? 0) + 1; };

    for(const [id, blueprint] of [...blueprints].sort(([a], [b]) => a.localeCompare(b))){
        const compose = blueprint['docker-compose.yml'];
        if(compose === undefined || blueprint['meta.json'] === undefined){
            skip('incomplete');
            continue;
        }

        let meta: BlueprintMeta;
        try{
            meta = JSON.parse(blueprint['meta.json']) as BlueprintMeta;
        }catch{
            skip('meta');
            continue;
        }

        const converted = convertBlueprint({ meta, compose, toml: blueprint['template.toml'] ?? null });
        if(!converted.ok){
            skip(converted.reason);
            continue;
        }

        const app = awesome.find(meta.links?.github, meta.name);
        const logo = meta.logo ? `https://raw.githubusercontent.com/${DOKPLOY.repository}/${DOKPLOY.branch}/blueprints/${id}/${meta.logo}` : null;
        entries.push({
            slug: id.toLowerCase(),
            name: meta.name,
            description: app?.description || withoutDokploy(meta.description),
            icon: app?.icon ?? logo,
            website: app?.website ?? meta.links?.website ?? null,
            spec: converted.value.spec,
            inputsSchema: converted.value.inputsSchema,
            catalogue: {
                // Blueprints of one repository are one app (Crawlab's master and worker, Puppetflow with Postgres)
                // even when awesome-selfhosted does not list it to say so.
                app: app?.name ?? repositoryKey(meta.links?.github) ?? meta.name,
                tags: app !== undefined && app.tags.length > 0 ? app.tags.slice(0, 3) : cleanTags(meta.tags ?? []).slice(0, 2),
                stars: app?.stars ?? 0,
                license: app?.license ?? null,
                version: meta.version ?? null,
                repository: meta.links?.github ?? app?.repository ?? null,
                listed: app !== undefined,
                logo
            }
        });
    }

    return { entries, skipped };
};

export interface CatalogueWrite{
    imported: number;
    removed: number;
}

export interface CatalogueSyncResult extends CatalogueWrite{
    skipped: Record<string, number>;
}

/*
 * Writes the catalogue's templates. A template someone made, or a built-in one, keeps its slug. A
 * catalogue template the sources no longer give goes, unless an install still reads it.
 */
export const writeCatalogue = async (entries: CatalogueEntry[]): Promise<CatalogueWrite> => {
    const existing = await Template.find({ where: { slug: In(entries.map((entry) => entry.slug)) } });
    const bySlug = new Map(existing.map((template) => [template.slug, template]));
    const rows = entries.flatMap((entry) => {
        const current = bySlug.get(entry.slug);
        if(current !== undefined && current.source !== TemplateSource.Catalogue) return [];
        return [Object.assign(current ?? Template.create(), entry, { source: TemplateSource.Catalogue, organizationId: null })];
    });

    // Written without announcing each row: hundreds of templates are one change to the catalogue, not hundreds.
    await Template.getRepository().save(rows, { chunk: 100, listeners: false });

    const stale = await Template.find({ where: { source: TemplateSource.Catalogue, slug: Not(In(entries.map((entry) => entry.slug))) }, select: { id: true } });
    const used = stale.length === 0 ? [] : await TemplateInstall.find({ where: { templateId: In(stale.map((template) => template.id)) }, select: { templateId: true } });
    const inUse = new Set(used.map((install) => install.templateId));
    const removable = stale.filter((template) => !inUse.has(template.id)).map((template) => template.id);
    if(removable.length > 0) await Template.getRepository().delete(removable);

    return { imported: rows.length, removed: removable.length };
};

/* Brings the catalogue up to date: both repositories in one download each, then every installable blueprint written. */
export const syncCatalogue = async (): Promise<CatalogueSyncResult> => {
    const [blueprints, described] = await Promise.all([
        fetchRepository(DOKPLOY.repository, DOKPLOY.branch),
        fetchRepository(AWESOME.repository, AWESOME.branch)
    ]);
    const awesome = indexAwesome(readTarball(described, (path) => AWESOME_FILE.test(path)));
    const { entries, skipped } = buildCatalogue(readTarball(blueprints, (path) => BLUEPRINT_FILE.test(path)), awesome);
    return { ...await writeCatalogue(entries), skipped };
};

const DAY = 24 * 60 * 60 * 1000;

/* Syncs shortly after the api starts, so a fresh install has a catalogue, then once a day. */
export const scheduleCatalogueSync = (timers: NodeJS.Timeout[], every: number = DAY): void => {
    const run = () => {
        syncCatalogue()
            .then(({ imported, removed, skipped }) => logger.info(`catalogue synced: ${imported} templates, ${removed} removed, ${Object.values(skipped).reduce((a, b) => a + b, 0)} blueprints left out`, { scope: 'catalogue' }))
            .catch((error) => logger.error('catalogue sync failed', error, { scope: 'catalogue' }));
    };
    timers.push(setTimeout(run, 30_000), setInterval(run, every));
};
