import { installStatusColor, installStatusLabel, isInstallTransient } from '@/modules/template/utils/install-status';
import { databaseStatusColor, databaseStatusLabel, isDatabaseTransient } from '@/modules/application/utils/status';
import { containerStatusColor, containerStatusLabel, isContainerTransient } from '@/modules/application/utils/container-status';
import { ENGINE_LABEL } from '@/modules/database/utils/engine';
import type { StatusColor } from '@/shared/utils/status';
import type { ContainerAddress } from '@quantum/contracts/modules/docker/domain';
import type { Database } from '@quantum/contracts/modules/database/domain';
import type { Repository } from '@quantum/contracts/modules/repository/domain';
import type { TemplateInstall, TemplateInstallService } from '@quantum/contracts/modules/template/domain';

/* source is where an application comes from; branch is the Git branch it deploys, when it has one. */
interface RowBase{
    key: string;
    name: string;
    source: string | null;
    branch: string | null;
    date: string;
}

export type Row =
    | RowBase & { kind: 'app'; repository: Repository }
    | RowBase & { kind: 'database'; database: Database }
    | RowBase & { kind: 'install'; install: TemplateInstall };

export type RowKind = 'repository' | 'database' | 'stack' | 'template';

export type KindFilter = 'all' | RowKind;

export type RowState = 'deploying' | 'failed' | 'running' | 'stopped';

export interface RowStatus{
    color: StatusColor;
    label: string;
    isTransient: boolean;
}

export interface RowGroup{
    state: RowState;
    rows: Row[];
}

const installSource = (install: TemplateInstall): string => {
    if(install.source !== null) return `${install.source.owner}/${install.source.repo}`;
    return install.compose === null ? 'Template' : 'Docker Compose';
};

const databaseSource = (database: Database): string =>
    database.version === null ? ENGINE_LABEL[database.engine] : `${ENGINE_LABEL[database.engine]} ${database.version}`;

export const buildRows = (repositories: Repository[], databases: Database[], installs: TemplateInstall[]): Row[] => [
    ...repositories.map((repository): Row => ({
        kind: 'app',
        key: `app-${repository.id}`,
        name: repository.name,
        source: repository.owner === null ? null : `${repository.owner}/${repository.name}`,
        branch: repository.branch,
        date: repository.createdAt,
        repository
    })),
    ...databases.map((database): Row => ({
        kind: 'database',
        key: `database-${database.id}`,
        name: database.name,
        source: databaseSource(database),
        branch: null,
        date: database.createdAt,
        database
    })),
    ...installs.map((install): Row => ({
        kind: 'install',
        key: `install-${install.id}`,
        name: install.name,
        source: installSource(install),
        branch: install.source?.branch ?? null,
        date: install.createdAt,
        install
    }))
];

const COMMIT = /^[0-9a-f]{40}$/i;

/* A branch as the list shows it: a pinned commit shortens to the seven characters Git itself prints. */
export const branchLabel = (branch: string): string => COMMIT.test(branch) ? branch.slice(0, 7) : branch;

export const kindOf = (row: Row): RowKind => {
    if(row.kind === 'app') return 'repository';
    if(row.kind === 'database') return 'database';
    return row.install.compose === null ? 'template' : 'stack';
};

export const countKinds = (rows: Row[]): Record<KindFilter, number> => {
    const counts: Record<KindFilter, number> = { all: rows.length, repository: 0, stack: 0, database: 0, template: 0 };
    for(const row of rows) counts[kindOf(row)] += 1;
    return counts;
};

export const statusOf = (row: Row): RowStatus => {
    if(row.kind === 'app'){
        const status = row.repository.containerStatus;
        return { color: containerStatusColor(status), label: containerStatusLabel(status), isTransient: isContainerTransient(status) };
    }

    if(row.kind === 'database'){
        const status = row.database.status;
        return { color: databaseStatusColor(status), label: databaseStatusLabel(status), isTransient: isDatabaseTransient(status) };
    }

    const status = row.install.status;
    return { color: installStatusColor(status), label: installStatusLabel(status), isTransient: isInstallTransient(status) };
};

export const stateOf = (row: Row): RowState => {
    const { color, isTransient } = statusOf(row);
    if(isTransient) return 'deploying';
    if(color === 'danger') return 'failed';
    return color === 'success' ? 'running' : 'stopped';
};

/* Attention first: what is changing, then what broke, then what is fine. */
const STATE_ORDER: readonly RowState[] = ['deploying', 'failed', 'running', 'stopped'];

export const STATE_STATUS: Record<RowState, RowStatus> = {
    deploying: { color: 'warning', label: 'Deploying', isTransient: true },
    failed: { color: 'danger', label: 'Failed', isTransient: false },
    running: { color: 'success', label: 'Running', isTransient: false },
    stopped: { color: 'default', label: 'Stopped', isTransient: false }
};

export const groupRows = (rows: Row[]): RowGroup[] =>
    STATE_ORDER
        .map((state) => ({ state, rows: rows.filter((row) => stateOf(row) === state) }))
        .filter((group) => group.rows.length > 0);

export const linkOf = (row: Row): string => {
    if(row.kind === 'app') return `/repositories/${row.repository.id}/overview`;
    if(row.kind === 'install') return `/installs/${row.install.id}/overview`;
    return `/databases/${row.database.id}/overview`;
};

const primaryService = (install: TemplateInstall): TemplateInstallService | undefined =>
    install.services.find((service) => service.kind === 'app' && service.ports.length > 0)
        ?? install.services.find((service) => service.kind === 'app')
        ?? install.services[0];

export const addressOf = (row: Row): ContainerAddress | null => {
    if(row.kind === 'app') return row.repository.address;
    if(row.kind === 'database') return row.database.address;
    return primaryService(row.install)?.address ?? null;
};
