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
    repository: string | null;
    stars: number;
    license: string | null;
    tags: string[];
    /* The shelves its tags put it on, the first one first: what the catalogue sorts it under. */
    shelves: string[];
    variants: Template[];
}

export type CatalogueSort = 'popular' | 'name';

export const OTHER_SHELF = 'Other';

/*
 * A dozen shelves in place of every tag awesome-selfhosted and Dokploy give, which run to a hundred and
 * mix kinds of app ("Note-taking & Editors") with what one runs on ("Postgres", "S3"). A tag goes on the
 * first shelf that names it, so the more particular shelves come first.
 */
const SHELVES: [string, RegExp][] = [
    ['AI', /\b(ai|artificial intelligence|llm|gpt|chatbots?|machine learning)\b/i],
    ['Automation', /automation|workflow|\bbots?\b|internet of things|\biot\b/i],
    ['Communication', /communication|\bchat\b|e-?mail|whatsapp|telegram|discord|forum|social|conferenc|\bsms\b|messag|\birc\b|voip|newsletter/i],
    ['Databases', /database|postgres|mysql|mariadb|mongo|redis|\bsql\b|search/i],
    ['Developer tools', /software development|developer|\bdev\b|devops|\bapi\b|\bgit\b|\bide\b|low.?code|no.?code|testing|\bci\b|serverless|backend|localization|\bcode\b/i],
    ['Documents', /document|note|knowledge|\bwiki|office|\bpdf\b|e-?books?|library|archiv/i],
    ['Files', /\bfiles?\b|storage|\bs3\b|backup|synchroni|\bsync\b|transfer|\bdrive\b/i],
    ['Media', /media|video|audio|music|photo|galler|stream|podcast|\bimages?\b|design|\bgames?\b|torrent|download/i],
    ['Monitoring', /monitor|analytic|observab|\blogging\b|\blogs?\b|metrics|uptime|status page/i],
    ['Security', /security|password|auth|identity|\bvpn\b|proxy|\bdns\b|firewall|\bsso\b|federated/i],
    ['Business', /money|budget|financ|accounting|invoic|\bcrm\b|customer|\berp\b|human resources|inventory|e-?commerce|\bshop|booking|ticket|resource planning/i],
    ['Productivity', /productivity|task|to-?do|calendar|contacts|groupware|project management|time tracking|scheduling|dashboard|\bpolls?\b|\bforms?\b/i],
    ['Content', /content management|\bcms\b|blog|static site|feed|\brss\b|publish|bookmark|\blinks?\b|url shorten|pastebin|learning|\bcourses?\b/i]
];

export const shelfOf = (tag: string): string => SHELVES.find(([, names]) => names.test(tag))?.[0] ?? OTHER_SHELF;

const shelvesOf = (tags: string[]): string[] => tags.length === 0 ? [OTHER_SHELF] : [...new Set(tags.map(shelfOf))];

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
        const tags = first.catalogue?.tags ?? [];
        return {
            key,
            name: first.name,
            description: first.description,
            icon: variants.find((variant) => variant.icon !== null)?.icon ?? null,
            logo: variants.find((variant) => variant.catalogue?.logo)?.catalogue?.logo ?? null,
            website: first.website,
            repository: variants.find((variant) => variant.catalogue?.repository)?.catalogue?.repository ?? null,
            stars: Math.max(0, ...variants.map((variant) => variant.catalogue?.stars ?? 0)),
            license: first.catalogue?.license ?? null,
            tags,
            shelves: shelvesOf(tags),
            variants
        };
    });
};

export const matchesGroup = (group: TemplateGroup, needle: string, shelf: string | null): boolean => {
    if(shelf !== null && !group.shelves.includes(shelf)) return false;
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

/* The shelves by how many apps they hold, the largest first and Other last. */
export const shelfCounts = (groups: TemplateGroup[]): [string, number][] => {
    const counts = new Map<string, number>();
    for(const group of groups) for(const shelf of group.shelves) counts.set(shelf, (counts.get(shelf) ?? 0) + 1);
    return [...counts].sort((a, b) => Number(a[0] === OTHER_SHELF) - Number(b[0] === OTHER_SHELF) || b[1] - a[1] || a[0].localeCompare(b[0]));
};

export const compactCount = (value: number): string =>
    value >= 1000 ? `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}k` : String(value);

export const serviceCount = servicesOf;
