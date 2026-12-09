import { config } from '@/shared/config';
import { reachOf } from '@/shared/tenancy';
import Metric from '@/modules/metric/models/Metric';
import type { Tenant } from '@/modules/organization/contracts/types/fastify';
import type { NetworkUsageStat, ResourceUsageStat, UsageApp } from '@quantum/contracts/modules/docker/domain';

const MAX_MINUTES = 43200;
const DEFAULT_MINUTES = 1440;

interface UsageRow extends UsageApp{
    incoming?: string | number;
    outgoing?: string | number;
    avgCpu?: string | number;
    avgMem?: string | number;
    maxMem?: string | number;
}

const table = (name: string): string =>
    config.databaseSchema === undefined ? `"${name}"` : `"${config.databaseSchema}"."${name}"`;

/* Every container with the app it runs for; the services of a stack all name the stack. */
const apps = (): string => `
    SELECT c.id AS "containerId", 'repository' AS kind, r.id AS "appId", r.alias AS name
    FROM ${table('docker_container')} c JOIN ${table('repository')} r ON r.id = c."repositoryId"
    UNION ALL
    SELECT d."containerId", 'database', d.id, d.name FROM ${table('database')} d WHERE d."containerId" IS NOT NULL
    UNION ALL
    SELECT (service->>'containerId')::int, 'install', i.id, i.name
    FROM ${table('template_install')} i, jsonb_array_elements(i.services) service
    WHERE service->>'containerId' IS NOT NULL
    UNION ALL
    SELECT s."containerId", 'codespace', s.id, s.name FROM ${table('codespace')} s WHERE s."containerId" IS NOT NULL
`;

const appOf = (row: UsageRow): UsageApp => ({ kind: row.kind, appId: row.appId, name: row.name });

export default class UsageService{
    async network(tenant: Tenant, rawMinutes: string | number | undefined): Promise<NetworkUsageStat[]>{
        // The counters only grow, so a container moved what they grew by; an app, what its containers did.
        const rows: UsageRow[] = await Metric.query(`
            WITH app AS (${apps()}),
            per_container AS (
                SELECT "containerId",
                       MAX("netRx") - MIN("netRx") AS incoming,
                       MAX("netTx") - MIN("netTx") AS outgoing
                FROM ${table('metric')}
                WHERE "organizationId" = ANY($1) AND ts >= $2 AND "containerId" IS NOT NULL
                GROUP BY "containerId"
            )
            SELECT a.kind, a."appId", a.name, SUM(pc.incoming) AS incoming, SUM(pc.outgoing) AS outgoing
            FROM per_container pc
            JOIN app a ON a."containerId" = pc."containerId"
            GROUP BY a.kind, a."appId", a.name
            ORDER BY outgoing DESC, incoming DESC
        `, this.#params(tenant, rawMinutes));

        return rows.map((row) => ({
            ...appOf(row),
            incoming: Number(row.incoming ?? 0),
            outgoing: Number(row.outgoing ?? 0)
        }));
    }

    async resources(tenant: Tenant, rawMinutes: string | number | undefined): Promise<ResourceUsageStat[]>{
        // A sampling round stamps every container with one time, so a round adds up a stack's containers.
        const rows: UsageRow[] = await Metric.query(`
            WITH app AS (${apps()}),
            per_round AS (
                SELECT a.kind, a."appId", a.name, m.ts,
                       SUM(m."cpuPercent") AS cpu,
                       SUM(m."memPercent") AS mem,
                       SUM(m."memUsage") AS used
                FROM ${table('metric')} m
                JOIN app a ON a."containerId" = m."containerId"
                WHERE m."organizationId" = ANY($1) AND m.ts >= $2
                GROUP BY a.kind, a."appId", a.name, m.ts
            )
            SELECT kind, "appId", name, AVG(cpu) AS "avgCpu", AVG(mem) AS "avgMem", MAX(used) AS "maxMem"
            FROM per_round
            GROUP BY kind, "appId", name
            ORDER BY "avgCpu" DESC
        `, this.#params(tenant, rawMinutes));

        return rows.map((row) => ({
            ...appOf(row),
            avgCpu: Number(row.avgCpu ?? 0),
            avgMem: Number(row.avgMem ?? 0),
            maxMem: Number(row.maxMem ?? 0)
        }));
    }

    #params(tenant: Tenant, rawMinutes: string | number | undefined): [number[], Date]{
        const minutes = Math.min(Number(rawMinutes) || DEFAULT_MINUTES, MAX_MINUTES);
        return [reachOf(tenant), new Date(Date.now() - minutes * 60 * 1000)];
    }
}
