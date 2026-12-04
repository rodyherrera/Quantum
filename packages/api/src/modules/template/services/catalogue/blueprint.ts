import { parse as parseToml } from 'smol-toml';
import { parse as parseYaml } from 'yaml';
import { composeToSpec, interpolateCompose } from '../composeSpec';
import type { InputDef, TemplateSpec } from '@quantum/contracts/modules/template/domain';

export interface BlueprintMeta{
    id: string;
    name: string;
    version?: string;
    description?: string;
    logo?: string;
    links?: { github?: string; website?: string; docs?: string };
    tags?: string[];
}

export interface BlueprintFiles{
    meta: BlueprintMeta;
    compose: string;
    toml: string | null;
}

export interface ConvertedBlueprint{
    spec: TemplateSpec;
    inputsSchema: InputDef[];
}

export type BlueprintResult = { ok: true; value: ConvertedBlueprint } | { ok: false; reason: string };

interface DomainEntry{
    serviceName?: string;
    port?: number;
}

/* Dokploy's helpers, `${password:32}` and the like, and what an install asks or makes for each. */
const HELPER = /\$\{([A-Za-z_]\w*)(?::([^}]*))?\}/g;
const WHOLE_HELPER = /^\$\{([A-Za-z_]\w*)(?::([^}]*))?\}$/;

const GENERATED: Record<string, InputDef['generate']> = { password: 'password', base64: 'token', hash: 'token', uuid: 'token' };
const ASKED: Record<string, Omit<InputDef, 'key'>> = {
    domain: { label: 'Domain', type: 'string', required: true },
    username: { label: 'Username', type: 'string', default: 'admin' },
    email: { label: 'Email', type: 'string', default: 'admin@example.com' }
};
/* Helpers an install cannot stand in for: a signed token, or a port picked on the host. */
const REFUSED = new Set(['jwt', 'randomPort', 'timestamp', 'timestamps']);

const labelOf = (key: string): string => {
    const words = key.replace(/_/g, ' ').trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
};

class Refused extends Error{}

/*
 * Turns the [variables] of a template.toml into what Quantum's templates know: inputs an install
 * asks for or generates, referenced as `${key}` where they are used, and constants written in place.
 */
class Variables{
    readonly inputs: InputDef[] = [];
    readonly #raw: Record<string, string>;
    readonly #resolved = new Map<string, string>();
    readonly #resolving = new Set<string>();

    constructor(raw: Record<string, unknown>){
        this.#raw = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)]));
    }

    #input(def: InputDef): string{
        if(!this.inputs.some((input) => input.key === def.key)) this.inputs.push(def);
        return `\${${def.key}}`;
    }

    /* A helper written on its own, as a variable's whole value, becomes an input under that variable's name. */
    #helper(key: string, helper: string): string | undefined{
        if(REFUSED.has(helper)) throw new Refused(`helper:${helper}`);
        const generate = GENERATED[helper];
        if(generate !== undefined) return this.#input({ key, label: labelOf(key), type: 'secret', generate });
        const asked = ASKED[helper];
        if(asked !== undefined) return this.#input({ key, ...asked, label: asked.label === 'Domain' ? asked.label : labelOf(key) });
        return undefined;
    }

    resolve(name: string): string{
        const cached = this.#resolved.get(name);
        if(cached !== undefined) return cached;
        const raw = this.#raw[name];
        if(raw === undefined) throw new Refused(`variable:${name}`);
        if(this.#resolving.has(name)) throw new Refused(`cycle:${name}`);
        this.#resolving.add(name);

        const whole = WHOLE_HELPER.exec(raw);
        const value = (whole !== null ? this.#helper(name, whole[1]!) : undefined) ?? this.expand(raw, name);
        this.#resolving.delete(name);
        this.#resolved.set(name, value);
        return value;
    }

    /* A value with references in it: each variable is resolved, and a helper inside a longer value gets an input of its own. */
    expand(value: string, owner: string): string{
        let inline = 0;
        return value.replace(HELPER, (_match, name: string) => {
            if(name in this.#raw) return this.resolve(name);
            inline += 1;
            const key = `${owner}_${inline}`.toLowerCase().replace(/\W/g, '_');
            const made = this.#helper(key, name);
            if(made === undefined) throw new Refused(`helper:${name}`);
            return made;
        });
    }
}

const envOf = (raw: unknown): Record<string, string> => {
    if(Array.isArray(raw)){
        const env: Record<string, string> = {};
        for(const entry of raw){
            const text = String(entry);
            const separator = text.indexOf('=');
            if(separator > 0) env[text.slice(0, separator).trim()] = text.slice(separator + 1);
        }
        return env;
    }
    if(typeof raw === 'object' && raw !== null) return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, String(value)]));
    return {};
};

interface RawService{
    network_mode?: unknown;
    volumes?: unknown[];
}

const servicesOf = (compose: string): RawService[] => {
    const document = parseYaml(compose) as { services?: Record<string, RawService | null> } | null;
    return Object.values(document?.services ?? {}).filter((service): service is RawService => typeof service === 'object' && service !== null);
};

const HOST_PATH = /^(\/|\.\.?\/|~|[A-Za-z]:\\)/;

/*
 * Whether a service mounts a path of the host. A blueprint from a public catalogue never gets one,
 * whatever the compose parser of this install accepts: a bound docker.sock is the host itself.
 */
const bindsHost = (service: RawService): boolean => (service.volumes ?? []).some((volume) => {
    if(typeof volume === 'string') return volume.includes(':') && HOST_PATH.test(volume.split(':')[0]!);
    if(typeof volume !== 'object' || volume === null) return false;
    const { type, source } = volume as { type?: unknown; source?: unknown };
    return type === 'bind' || (typeof source === 'string' && HOST_PATH.test(source));
});

/* An install fills its `${key}`s into environment values and commands; an image has to be named as it is. */
const strayPlaceholder = (spec: TemplateSpec): string | undefined => {
    for(const [name, service] of Object.entries(spec.services)){
        if(service.image?.includes('${')) return `placeholder:${name}`;
    }
    return undefined;
};

/*
 * One of Dokploy's blueprints as a Quantum template, or why it cannot be one. The compose file reads
 * its values from the .env Dokploy writes out of [config.env]; here they are written into it, so
 * what is left are the inputs an install fills in. Dokploy reaches an app through a domain on its
 * proxy; Quantum publishes the port that domain pointed at instead.
 */
export const convertBlueprint = ({ compose, toml }: BlueprintFiles): BlueprintResult => {
    try{
        const config = toml === null ? {} : parseToml(toml) as { variables?: Record<string, unknown>; config?: { env?: unknown; mounts?: unknown[]; domains?: DomainEntry[] } };
        if((config.config?.mounts ?? []).length > 0) return { ok: false, reason: 'mounts' };

        // An env value may name another env key as well as a variable, and a helper written straight into
        // one (`SECRET = "${password:32}"`) becomes an input under that key.
        const declared = config.variables ?? {};
        const envRaw = envOf(config.config?.env);
        const variables = new Variables({ ...envRaw, ...declared });
        const env = Object.fromEntries(Object.entries(envRaw).map(([key, value]) => [key, key in declared ? variables.expand(value, key) : variables.resolve(key)]));

        // Checked once the values are in: `${CONFIG_PATH:-/opt/app}:/config` is a host path only after.
        const interpolated = interpolateCompose(compose, env, { strict: false });
        const raw = servicesOf(interpolated);
        if(raw.some((service) => service.network_mode === 'host')) return { ok: false, reason: 'host-network' };
        if(raw.some(bindsHost)) return { ok: false, reason: 'bind-mount' };

        // A public blueprint never binds the host, whatever this install allows the stacks people write.
        const spec = composeToSpec(interpolated, { allowHostBinds: false });
        const stray = strayPlaceholder(spec);
        if(stray !== undefined) return { ok: false, reason: stray };

        for(const domain of config.config?.domains ?? []){
            const service = domain.serviceName === undefined ? undefined : spec.services[domain.serviceName];
            const port = Number(domain.port);
            if(service === undefined || !Number.isInteger(port)) continue;
            if(!(service.ports ?? []).some((entry) => entry.target === port)) service.ports = [...(service.ports ?? []), { target: port }];
        }

        return { ok: true, value: { spec, inputsSchema: variables.inputs } };
    }catch(error){
        if(error instanceof Refused) return { ok: false, reason: error.message };
        // composeToSpec throws `TemplateInstall::UnsupportedCompose:bind-mount:service:path`; the kind is what matters.
        const [, detail = ''] = String((error as Error).message).split('::');
        const [code, kind] = detail.split(':');
        return { ok: false, reason: kind ?? code ?? 'invalid' };
    }
};
