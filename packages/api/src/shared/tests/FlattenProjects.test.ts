import { describe, expect, it } from 'vitest';
import { useApp } from '@tests/harness';
import { seed } from '@tests/Seed';
import { config } from '@/shared/config';
import Database from '@/modules/database/models/Database';
import Repository from '@/modules/repository/models/Repository';
import TemplateInstall from '@/modules/template/models/TemplateInstall';
import OrganizationMembership from '@/modules/organization/models/OrganizationMembership';
import Job from '@/modules/deployment/models/Job';
import { DatabaseEngine } from '@quantum/contracts/modules/database/domain';
import { OrganizationRole } from '@quantum/contracts/modules/organization/domain';
import { JobType } from '@quantum/contracts/modules/deployment/domain';
import { FlattenProjects1796774400000 } from '../migrations/FlattenProjects1796774400000';

useApp();

const schema = config.databaseSchema!;
const table = (name: string) => `"${schema}"."${name}"`;
const connection = () => Database.getRepository().manager.connection;
const query = (sql: string, parameters: unknown[] = []) => connection().query(sql, parameters);

/* Drops the unique index over these columns, as the old schema had none there. */
const dropUnique = async (tableName: string, columns: string) => {
    const [index] = await query(
        `SELECT indexname FROM pg_indexes WHERE schemaname = $1 AND tablename = $2 AND indexdef LIKE $3`,
        [schema, tableName, `%UNIQUE%(${columns})`]
    );
    await query(`DROP INDEX "${schema}"."${index.indexname}"`);
};

/* The schema as it stood with projects: a project table, and a "projectId" on what lived in one. */
const restoreProjects = async () => {
    await query(`CREATE TABLE ${table('project')} (id serial PRIMARY KEY, name varchar NOT NULL, "organizationId" int NOT NULL)`);
    for(const name of ['repository', 'template_install', 'database', 'organization_membership']){
        await query(`ALTER TABLE ${table(name)} ADD COLUMN "projectId" int`);
    }
    await dropUnique('database', '"organizationId", name');
    await dropUnique('organization_membership', '"userId", "organizationId"');
};

const projectIn = async (organizationId: number): Promise<number> =>
    (await query(`INSERT INTO ${table('project')} (name, "organizationId") VALUES ('p', $1) RETURNING id`, [organizationId]))[0].id;

const databaseIn = async (organizationId: number, projectId: number, name: string): Promise<Database> => {
    const database = await Database.create({ name, engine: DatabaseEngine.Postgres, version: '16', organizationId, backups: [] }).save();
    await query(`UPDATE ${table('database')} SET "projectId" = $1 WHERE id = $2`, [projectId, database.id]);
    return database;
};

describe('FlattenProjects', () => {
    it('fits rows written with projects to a schema without them, and synchronize then holds', async () => {
        const { user, org } = await seed.orgContext();
        const other = await seed.orgContext();
        await restoreProjects();
        const [first, second, elsewhere] = [await projectIn(org.id), await projectIn(org.id), await projectIn(other.org.id)];

        const kept = await databaseIn(org.id, first, 'pg');
        const renamed = await databaseIn(org.id, second, 'pg');
        const untouched = await databaseIn(org.id, second, 'cache');
        const foreign = await databaseIn(other.org.id, elsewhere, 'pg');

        const repository = await Repository.create({
            name: 'shop', alias: 'shop', url: 'https://github.test/shop', userId: user.id, organizationId: null
        }).save();
        await query(`UPDATE ${table('repository')} SET "projectId" = $1 WHERE id = $2`, [first, repository.id]);
        const install = await TemplateInstall.create({ name: 'stack', organizationId: null, userId: user.id, nodeId: 'local', services: [] }).save();
        await query(`UPDATE ${table('template_install')} SET "projectId" = $1 WHERE id = $2`, [second, install.id]);

        const member = await seed.member(org, OrganizationRole.Viewer);
        const [atOrganization] = await OrganizationMembership.findBy({ userId: member.id });
        const twice = await OrganizationMembership.create({ userId: member.id, organizationId: org.id, role: OrganizationRole.Owner }).save();
        const atProject = await OrganizationMembership.create({ userId: member.id, organizationId: org.id, role: OrganizationRole.Admin }).save();
        await query(`UPDATE ${table('organization_membership')} SET "projectId" = $1 WHERE id = $2`, [first, atProject.id]);

        await Job.create({ type: 'project:cascade-delete' as JobType, payload: {} }).save();
        const queued = await Job.create({ type: JobType.Reconcile, payload: {} }).save();

        const runner = connection().createQueryRunner();
        try{
            await new FlattenProjects1796774400000().up(runner);
        }finally{
            await runner.release();
        }
        await connection().synchronize();

        const names = Object.fromEntries((await Database.find()).map((database) => [database.id, database.name]));
        expect(names).toEqual({
            [kept.id]: 'pg',
            [renamed.id]: `pg-${renamed.id}`,
            [untouched.id]: 'cache',
            [foreign.id]: 'pg'
        });
        expect((await Repository.findOneByOrFail({ id: repository.id })).organizationId).toBe(org.id);
        expect((await TemplateInstall.findOneByOrFail({ id: install.id })).organizationId).toBe(org.id);
        expect((await OrganizationMembership.findBy({ userId: member.id })).map((membership) => membership.id)).toEqual([atOrganization!.id]);
        expect(twice.id).toBeGreaterThan(atOrganization!.id);
        expect((await Job.find()).map((job) => job.id)).toEqual([queued.id]);

        const leftovers = await query(
            `SELECT table_name FROM information_schema.columns WHERE table_schema = $1 AND column_name = 'projectId'`,
            [schema]
        );
        expect(leftovers).toEqual([]);
        expect(await query(`SELECT to_regclass($1) AS project`, [`"${schema}".project`])).toEqual([{ project: null }]);
    });

    it('passes over a database that never had projects', async () => {
        const runner = connection().createQueryRunner();
        try{
            await new FlattenProjects1796774400000().up(runner);
        }finally{
            await runner.release();
        }
    });
});
