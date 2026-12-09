import { config } from '@/shared/config';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const table = (name: string): string =>
    config.databaseSchema === undefined ? `"${name}"` : `"${config.databaseSchema}"."${name}"`;

const hasColumn = async (runner: QueryRunner, tableName: string, column: string): Promise<boolean> => {
    const rows: unknown[] = await runner.query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = COALESCE($1, current_schema()) AND table_name = $2 AND column_name = $3`,
        [config.databaseSchema ?? null, tableName, column]
    );
    return rows.length > 0;
};

/*
 * Apps no longer live in projects: an organization holds them all, side by side. This runs before
 * synchronize drops every "projectId", so what synchronize then asks of the rows already holds:
 *
 *   - an app without an organization of its own takes its project's;
 *   - a database name is unique in its organization, not its project, so a name two projects shared
 *     keeps it on the oldest and gains its id on the others;
 *   - a member belongs to an organization once, so memberships held at a project go, and so do
 *     project cascades still queued;
 *   - the projects themselves go.
 *
 * Each step looks for what it changes first, so a fresh database, or one already flattened, passes.
 */
export class FlattenProjects1796774400000 implements MigrationInterface{
    name = 'FlattenProjects1796774400000';

    async up(runner: QueryRunner): Promise<void>{
        const hasProjects = await hasColumn(runner, 'project', 'organizationId');

        for(const tableName of ['repository', 'template_install']){
            if(!hasProjects || !await hasColumn(runner, tableName, 'projectId')) continue;
            await runner.query(`
                UPDATE ${table(tableName)} app SET "organizationId" = project."organizationId"
                FROM ${table('project')} project
                WHERE app."organizationId" IS NULL AND app."projectId" = project.id
            `);
        }

        if(await hasColumn(runner, 'database', 'projectId')){
            await runner.query(`
                UPDATE ${table('database')} later SET name = later.name || '-' || later.id
                FROM ${table('database')} first
                WHERE first."organizationId" = later."organizationId" AND first.name = later.name AND first.id < later.id
            `);
        }

        if(await hasColumn(runner, 'organization_membership', 'projectId')){
            await runner.query(`DELETE FROM ${table('organization_membership')} WHERE "projectId" IS NOT NULL`);
            await runner.query(`
                DELETE FROM ${table('organization_membership')} later
                USING ${table('organization_membership')} first
                WHERE first."userId" = later."userId" AND first."organizationId" = later."organizationId" AND first.id < later.id
            `);
        }

        if(await hasColumn(runner, 'job', 'type')){
            await runner.query(`DELETE FROM ${table('job')} WHERE type = 'project:cascade-delete'`);
        }

        if(hasProjects) await runner.query(`DROP TABLE ${table('project')}`);
    }

    async down(): Promise<void>{
        throw new Error('FlattenProjects cannot be undone: the projects and what they held are gone.');
    }
}
