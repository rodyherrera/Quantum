import type { Template } from '@quantum/contracts/modules/template/domain';

/* One app of the catalogue: its variants (alone, with Postgres, with workers) install the same thing. */
export interface TemplateGroup{
    key: string;
    name: string;
    description: string | null;
    icon: string | null;
    /* Dokploy's logo, shown when the icon does not load. */
    logo: string | null;
    website: string | null;
    stars: number;
    license: string | null;
    tags: string[];
    variants: Template[];
}

export type CatalogueSort = 'popular' | 'name';

const servicesOf = (template: Template): number => Object.keys(template.spec.services).length;

const appOf = (template: Template): string => template.catalogue?.app ?? template.name;

const keyOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/* The plainest variant first: the one named after the app, then the one with fewest services. */
const byPlainest = (key: string) => (a: Template, b: Template): number =>
    Number(keyOf(b.slug) === key) - Number(keyOf(a.slug) === key) || servicesOf(a) - servicesOf(b) || a.name.localeCompare(b.name);

export const groupTemplates = (templates: Template[]): TemplateGroup[] => {
    const groups = new Map<string, Template[]>();
    for(const template of templates){
        const key = keyOf(appOf(template));
        groups.set(key, [...(groups.get(key) ?? []), template]);
    }

    return [...groups].map(([key, members]) => {
        const variants = [...members].sort(byPlainest(key));
        const first = variants[0]!;
        return {
            key,
            name: first.name,
            description: first.description,
            icon: variants.find((variant) => variant.icon !== null)?.icon ?? null,
            logo: variants.find((variant) => variant.catalogue?.logo)?.catalogue?.logo ?? null,
            website: first.website,
            stars: Math.max(0, ...variants.map((variant) => variant.catalogue?.stars ?? 0)),
            license: first.catalogue?.license ?? null,
            tags: first.catalogue?.tags ?? [],
            variants
        };
    });
};

export const matchesGroup = (group: TemplateGroup, needle: string, tag: string | null): boolean => {
    if(tag !== null && !group.tags.includes(tag)) return false;
    if(needle === '') return true;
    return [group.name, group.description ?? '', ...group.tags, ...group.variants.map((variant) => `${variant.name} ${variant.slug}`)]
        .join(' ')
        .toLowerCase()
        .includes(needle);
};

export const sortGroups = (groups: TemplateGroup[], sort: CatalogueSort): TemplateGroup[] =>
    [...groups].sort(sort === 'name'
        ? (a, b) => a.name.localeCompare(b.name)
        : (a, b) => b.stars - a.stars || a.name.localeCompare(b.name));

/* The categories by how many apps they hold, the largest first. */
export const tagCounts = (groups: TemplateGroup[]): [string, number][] => {
    const counts = new Map<string, number>();
    for(const group of groups) for(const tag of group.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

export const compactCount = (value: number): string =>
    value >= 1000 ? `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}k` : String(value);

export const serviceCount = servicesOf;
