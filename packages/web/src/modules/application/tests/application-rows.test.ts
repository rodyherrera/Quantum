import { describe, expect, it } from 'vitest';
import { branchLabel, buildRows, groupRows, kindOf, stateOf } from '@/modules/application/utils/application-rows';
import { ContainerStatus } from '@quantum/contracts/modules/docker/domain';
import { DatabaseEngine, DatabaseStatus } from '@quantum/contracts/modules/database/domain';
import { TemplateInstallStatus } from '@quantum/contracts/modules/template/domain';
import type { Row } from '@/modules/application/utils/application-rows';
import type { Database } from '@quantum/contracts/modules/database/domain';
import type { Repository } from '@quantum/contracts/modules/repository/domain';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

const base = { source: null, branch: null, date: '2026-09-06T21:15:00.000Z' };

const app = (id: number, containerStatus: ContainerStatus | null): Row =>
    ({ ...base, kind: 'app', key: `app-${id}`, name: `app-${id}`, repository: { id, containerStatus } as Repository });

const database = (id: number, status: DatabaseStatus): Row =>
    ({ ...base, kind: 'database', key: `database-${id}`, name: `db-${id}`, database: { id, status } as Database });

const install = (id: number, status: TemplateInstallStatus, compose: string | null): Row =>
    ({ ...base, kind: 'install', key: `install-${id}`, name: `install-${id}`, install: { id, status, compose } as TemplateInstall });

describe('application rows', () => {
    it('folds every status into four states', () => {
        expect(stateOf(app(1, ContainerStatus.Building))).toBe('deploying');
        expect(stateOf(app(2, ContainerStatus.Error))).toBe('failed');
        expect(stateOf(app(3, ContainerStatus.Running))).toBe('running');
        expect(stateOf(app(4, null))).toBe('stopped');
        expect(stateOf(database(5, DatabaseStatus.BackingUp))).toBe('deploying');
        expect(stateOf(install(6, TemplateInstallStatus.Stopped, null))).toBe('stopped');
    });

    it('groups what needs attention first and drops empty groups', () => {
        const rows = [app(1, ContainerStatus.Running), app(2, ContainerStatus.Error), database(3, DatabaseStatus.Provisioning)];

        expect(groupRows(rows).map((group) => [group.state, group.rows.map((row) => row.key)])).toEqual([
            ['deploying', ['database-3']],
            ['failed', ['app-2']],
            ['running', ['app-1']]
        ]);
    });

    it('tells a compose stack from a one-click template', () => {
        expect(kindOf(install(1, TemplateInstallStatus.Running, 'services: {}'))).toBe('stack');
        expect(kindOf(install(2, TemplateInstallStatus.Running, null))).toBe('template');
        expect(kindOf(database(3, DatabaseStatus.Running))).toBe('database');
    });

    it('keeps where an application comes from apart from the branch it deploys', () => {
        const rows = buildRows(
            [{ id: 1, name: 'site', owner: 'acme', branch: 'main', createdAt: base.date } as Repository],
            [{ id: 2, name: 'cache', engine: DatabaseEngine.Mongodb, version: '7', createdAt: base.date } as Database],
            [
                { id: 3, name: 'stack', compose: 'services: {}', source: { owner: 'acme', repo: 'infra', branch: 'prod' }, createdAt: base.date } as TemplateInstall,
                { id: 4, name: 'local', compose: 'services: {}', source: null, createdAt: base.date } as TemplateInstall
            ]
        );

        expect(rows.map(({ source, branch }) => [source, branch])).toEqual([
            ['acme/site', 'main'],
            ['MongoDB 7', null],
            ['acme/infra', 'prod'],
            ['Docker Compose', null]
        ]);
    });

    it('shortens a pinned commit and leaves a branch name alone', () => {
        expect(branchLabel('b146a1369f50f2f4b0d23de6fff80d6d3696bd67')).toBe('b146a13');
        expect(branchLabel('feat/rush-backend-admin')).toBe('feat/rush-backend-admin');
    });
});
