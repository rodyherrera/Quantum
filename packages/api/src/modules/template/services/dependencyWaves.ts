import type { TemplateServiceSpec, TemplateSpec } from '@quantum/contracts/modules/template/domain';

/*
 * The stack's services in waves: a service waits for the wave that holds the last of its `depends_on`,
 * and every service of a wave starts at once, as `docker compose up` does. A dependency loop, which
 * compose refuses, starts with whatever it reached.
 */
export const dependencyWaves = (spec: TemplateSpec): Array<Array<[string, TemplateServiceSpec]>> => {
    const services = spec.services ?? {};
    const levels = new Map<string, number>();

    const levelOf = (name: string, trail: Set<string>): number => {
        const known = levels.get(name);
        if(known !== undefined) return known;
        if(trail.has(name)) return 0;
        trail.add(name);
        const dependencies = (services[name].depends_on ?? []).filter((dependency) => dependency in services);
        const level = dependencies.length === 0 ? 0 : 1 + Math.max(...dependencies.map((dependency) => levelOf(dependency, trail)));
        trail.delete(name);
        levels.set(name, level);
        return level;
    };

    const waves: Array<Array<[string, TemplateServiceSpec]>> = [];
    for(const [name, service] of Object.entries(services)){
        const level = levelOf(name, new Set());
        (waves[level] ??= []).push([name, service]);
    }
    return waves.filter((wave) => wave !== undefined);
};
