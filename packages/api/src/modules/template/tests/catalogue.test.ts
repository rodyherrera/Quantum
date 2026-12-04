import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { convertBlueprint } from '../services/catalogue/blueprint';
import { cleanTag, indexAwesome } from '../services/catalogue/awesome';
import { readTarball } from '../services/catalogue/tarball';
import { buildCatalogue } from '../services/catalogue/syncCatalogue';

const meta = { id: 'n8n', name: 'n8n', version: '1.104.0', logo: 'n8n.png', links: { github: 'https://github.com/n8n-io/n8n' }, tags: ['automation'] };

const N8N_COMPOSE = `services:
  n8n:
    image: docker.n8n.io/n8nio/n8n:1.104.0
    environment:
      - N8N_HOST=\${N8N_HOST}
      - WEBHOOK_URL=https://\${N8N_HOST}/
      - DB_PASSWORD=\${DB_PASSWORD}
      - TZ=\${GENERIC_TIMEZONE}
    command: start --secret \${DB_PASSWORD}
    volumes:
      - n8n_data:/home/node/.n8n
volumes:
  n8n_data:
`;

const N8N_TOML = `[variables]
main_domain = "\${domain}"
db_password = "\${password:32}"

[config]
mounts = []

[[config.domains]]
serviceName = "n8n"
port = 5_678
host = "\${main_domain}"

[config.env]
N8N_HOST = "\${main_domain}"
DB_PASSWORD = "\${db_password}"
GENERIC_TIMEZONE = "Europe/Berlin"
`;

describe('convertBlueprint', () => {
    it('writes the env into the compose and leaves the inputs an install fills in', () => {
        const result = convertBlueprint({ meta, compose: N8N_COMPOSE, toml: N8N_TOML });

        expect(result.ok).toBe(true);
        if(!result.ok) return;
        const service = result.value.spec.services.n8n!;
        expect(service.environment).toEqual({
            N8N_HOST: '${main_domain}',
            WEBHOOK_URL: 'https://${main_domain}/',
            DB_PASSWORD: '${db_password}',
            TZ: 'Europe/Berlin'
        });
        expect(service.command).toBe('start --secret ${db_password}');
        expect(result.value.inputsSchema).toEqual([
            { key: 'main_domain', label: 'Domain', type: 'string', required: true },
            { key: 'db_password', label: 'Db password', type: 'secret', generate: 'password' }
        ]);
    });

    it('publishes the port a Dokploy domain pointed at', () => {
        const result = convertBlueprint({ meta, compose: N8N_COMPOSE, toml: N8N_TOML });

        expect(result.ok && result.value.spec.services.n8n!.ports).toEqual([{ target: 5678 }]);
    });

    it('turns a helper written straight into an env value into an input under its key', () => {
        const result = convertBlueprint({
            meta,
            compose: 'services:\n  app:\n    image: app:1\n    environment:\n      SECRET: ${SECRET}\n',
            toml: '[config.env]\nSECRET = "${base64:64}"\n'
        });

        expect(result.ok && result.value.inputsSchema).toEqual([{ key: 'SECRET', label: 'SECRET', type: 'secret', generate: 'token' }]);
    });

    it('leaves out what Quantum cannot run as it is', () => {
        const bind = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n    volumes:\n      - ./config:/config\n', toml: null });
        const mounts = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n', toml: '[[config.mounts]]\nfilePath = "/a"\ncontent = "b"\n' });
        const host = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n    network_mode: host\n', toml: null });
        const jwt = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n', toml: '[variables]\nkey = "${jwt:secret}"\n[config.env]\nKEY = "${key}"\n' });

        expect([bind, mounts, host, jwt].map((result) => !result.ok && result.reason)).toEqual(['bind-mount', 'mounts', 'host-network', 'helper:jwt']);
    });

    it('never takes a host path, even an absolute one a compose parser lets through', () => {
        const socket = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n    volumes:\n      - /var/run/docker.sock:/var/run/docker.sock\n', toml: null });
        const long = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n    volumes:\n      - type: bind\n        source: /etc\n        target: /host-etc\n', toml: null });
        const named = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n    volumes:\n      - data:/data\n      - /cache\n', toml: null });

        const defaulted = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n    volumes:\n      - ${CONFIG_PATH:-/opt/app/config}:/config\n', toml: null });
        const fromEnv = convertBlueprint({ meta, compose: 'services:\n  app:\n    image: app:1\n    volumes:\n      - ${DATA}:/data\n', toml: '[config.env]\nDATA = "/srv/data"\n' });

        expect([socket, long, defaulted, fromEnv].map((result) => !result.ok && result.reason)).toEqual(['bind-mount', 'bind-mount', 'bind-mount', 'bind-mount']);
        expect(named.ok).toBe(true);
    });
});

describe('awesome-selfhosted index', () => {
    const files: [string, Buffer][] = [
        ['software/n8n.yml', Buffer.from('name: n8n\ndescription: Workflow automation.\nlicenses: [Apache-2.0]\ntags: [Automation]\nsource_code_url: https://github.com/n8n-io/n8n\nstargazers_count: 212357\n')],
        ['software/old.yml', Buffer.from('name: Old\narchived: true\n')]
    ];

    it('finds an app by its repository, or else by its name', () => {
        const index = indexAwesome(files);

        expect(index.find('https://github.com/N8N-io/n8n.git', 'whatever')?.stars).toBe(212357);
        expect(index.find(undefined, 'N8N')?.license).toBe('Apache-2.0');
        expect(index.find(undefined, 'Old')).toBeUndefined();
    });

    it('keeps the first part of a tag', () => {
        expect(cleanTag('Media Streaming - Video Streaming')).toBe('Media Streaming');
        expect(cleanTag('ai')).toBe('AI');
        expect(cleanTag('self-hosted')).toBeNull();
    });
});

/* A .tar.gz as GitHub serves one: every path under a `repo-sha/` folder. */
const tarball = (files: Record<string, string>): Buffer => {
    const blocks: Buffer[] = [];
    for(const [path, content] of Object.entries(files)){
        const header = Buffer.alloc(512);
        header.write(`repo-sha/${path}`, 0);
        header.write('0000644\0', 100);
        header.write(`${Buffer.byteLength(content).toString(8).padStart(11, '0')}\0`, 124);
        header.write('0', 156);
        header.write('ustar\0', 257);
        const body = Buffer.alloc(Math.ceil(Buffer.byteLength(content) / 512) * 512);
        body.write(content);
        blocks.push(header, body);
    }
    blocks.push(Buffer.alloc(1024));
    return gzipSync(Buffer.concat(blocks));
};

describe('readTarball', () => {
    it('reads the files asked for, without the top folder', () => {
        const files = readTarball(tarball({ 'blueprints/n8n/meta.json': '{}', 'blueprints/n8n/n8n.png': 'png' }), (path) => path.endsWith('.json'));

        expect([...files.keys()]).toEqual(['blueprints/n8n/meta.json']);
        expect(files.get('blueprints/n8n/meta.json')!.toString()).toBe('{}');
    });
});

describe('buildCatalogue', () => {
    it('describes a blueprint with awesome-selfhosted and counts what it leaves out', () => {
        const files = new Map(Object.entries({
            'blueprints/n8n/meta.json': JSON.stringify({ ...meta, description: 'Automates things. Deploy it with Dokploy in minutes.' }),
            'blueprints/n8n/docker-compose.yml': N8N_COMPOSE,
            'blueprints/n8n/template.toml': N8N_TOML,
            'blueprints/bound/meta.json': JSON.stringify({ id: 'bound', name: 'Bound' }),
            'blueprints/bound/docker-compose.yml': 'services:\n  app:\n    image: app:1\n    volumes:\n      - ./data:/data\n'
        }).map(([path, content]) => [path, Buffer.from(content)]));

        const listed = buildCatalogue(files, indexAwesome([['software/n8n.yml', Buffer.from('name: n8n\ndescription: Workflow automation.\ntags: [Automation]\nsource_code_url: https://github.com/n8n-io/n8n\nstargazers_count: 9\n')]]));
        const unlisted = buildCatalogue(files, indexAwesome([]));

        expect(listed.skipped).toEqual({ 'bind-mount': 1 });
        expect(listed.entries).toHaveLength(1);
        expect(listed.entries[0]).toMatchObject({ slug: 'n8n', description: 'Workflow automation.', catalogue: { app: 'n8n', tags: ['Automation'], stars: 9, listed: true } });
        expect(unlisted.entries[0]).toMatchObject({ description: 'Automates things.', catalogue: { app: 'n8n-io/n8n', tags: ['Automation'], stars: 0, listed: false } });
        expect(unlisted.entries[0]!.icon).toContain('/blueprints/n8n/n8n.png');
        expect(listed.entries[0]!.catalogue.logo).toBe(unlisted.entries[0]!.icon);
    });
});
