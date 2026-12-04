import { parse } from 'yaml';

/* One app of awesome-selfhosted-data, the fields the catalogue reads. */
export interface AwesomeApp{
    name: string;
    description: string;
    website: string | null;
    repository: string | null;
    license: string | null;
    tags: string[];
    stars: number;
    icon: string | null;
}

interface AwesomeEntry{
    name?: string;
    description?: string;
    website_url?: string;
    source_code_url?: string;
    licenses?: string[];
    tags?: string[];
    stargazers_count?: number;
    icon_url?: string;
    archived?: boolean;
}

const RENAME: Record<string, string> = { Ai: 'AI', Api: 'API', Ui: 'UI', Iot: 'IoT', Cms: 'CMS', Crm: 'CRM', Erp: 'ERP', Devops: 'DevOps' };

/* Tags every app here would carry, which sort nothing. */
const GENERIC = new Set(['self-hosted', 'self hosted', 'selfhosted', 'open-source', 'open source', 'docker']);

/*
 * A tag as the catalogue shows it: awesome-selfhosted's "Media Streaming - Video Streaming" keeps its
 * first part, Dokploy's lower-case "ai" reads "AI", and a tag that sorts nothing is dropped (null).
 */
export const cleanTag = (tag: string): string | null => {
    const head = tag.split(/ - | \(/)[0]!.trim();
    if(head === '' || GENERIC.has(head.toLowerCase())) return null;
    const titled = head.charAt(0).toUpperCase() + head.slice(1);
    return RENAME[titled] ?? titled;
};

export const cleanTags = (tags: string[]): string[] =>
    [...new Set(tags.map(cleanTag).filter((tag): tag is string => tag !== null))];

export const repositoryKey = (url: string | undefined | null): string | null => {
    const match = url ? /github\.com\/([^/]+\/[^/#?]+)/i.exec(url) : null;
    return match ? match[1]!.toLowerCase().replace(/\.git$/, '') : null;
};

export const nameKey = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface AwesomeIndex{
    find: (repository: string | undefined, name: string) => AwesomeApp | undefined;
    size: number;
}

/* The apps of awesome-selfhosted-data (one YAML file each), found by their GitHub repository or else by name. */
export const indexAwesome = (files: Iterable<[string, Buffer]>): AwesomeIndex => {
    const byRepository = new Map<string, AwesomeApp>();
    const byName = new Map<string, AwesomeApp>();

    for(const [, content] of files){
        let entry: AwesomeEntry;
        try{
            entry = parse(content.toString('utf8')) as AwesomeEntry;
        }catch{
            continue;
        }
        if(!entry?.name || entry.archived === true) continue;

        const app: AwesomeApp = {
            name: entry.name,
            description: entry.description ?? '',
            website: entry.website_url ?? null,
            repository: entry.source_code_url ?? null,
            license: entry.licenses?.[0] ?? null,
            tags: cleanTags(entry.tags ?? []),
            stars: entry.stargazers_count ?? 0,
            icon: entry.icon_url ?? null
        };
        const repository = repositoryKey(entry.source_code_url);
        if(repository !== null) byRepository.set(repository, app);
        byName.set(nameKey(entry.name), app);
    }

    return {
        find: (repository, name) => {
            const key = repositoryKey(repository);
            return (key === null ? undefined : byRepository.get(key)) ?? byName.get(nameKey(name));
        },
        size: byName.size
    };
};
