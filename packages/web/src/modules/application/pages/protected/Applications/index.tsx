import { useState } from 'react';
import { LinesSkeleton, PageSkeleton, TableSkeleton } from '@/shared/components/skeletons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input, Label, ListBox, ListBoxItem, Select, TextField } from '@heroui/react';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import ListPageShell from '@/shared/components/ListPageShell';
import ErrorState from '@/shared/components/ErrorState';
import CenterState from '@/shared/components/CenterState';
import DeleteConfirmDialog from '@/shared/components/DeleteConfirmDialog';
import Modal from '@/shared/components/Modal';
import InlineError from '@/shared/components/InlineError';
import ApplicationsHeader from '@/modules/application/components/ApplicationsHeader';
import ApplicationsFilters from '@/modules/application/components/ApplicationsFilters';
import ApplicationsList from '@/modules/application/components/ApplicationsList';
import ConnectionStringField from '@/modules/database/components/ConnectionStringField';
import DeleteRepositoryDialog from '@/modules/repository/components/DeleteRepositoryDialog';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { pickProject, useProjects } from '@/modules/project/hooks/use-projects';
import { buildRows, countKinds, kindOf } from '@/modules/application/utils/application-rows';
import { formatDate } from '@/shared/utils/format-date';
import { applicationCopy as copy } from '@/modules/application/utils/error-messages';
import { DatabaseEngine } from '@quantum/contracts/modules/database/domain';
import type { KindFilter } from '@/modules/application/utils/application-rows';
import type { TemplateInstallOperation } from '@quantum/contracts/modules/template/http';
import type { Database } from '@quantum/contracts/modules/database/domain';
import type { Repository } from '@quantum/contracts/modules/repository/domain';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

const ENGINE_LABEL: Record<DatabaseEngine, string> = {
    [DatabaseEngine.Postgres]: 'PostgreSQL',
    [DatabaseEngine.Mysql]: 'MySQL',
    [DatabaseEngine.Mariadb]: 'MariaDB',
    [DatabaseEngine.Mongodb]: 'MongoDB',
    [DatabaseEngine.Redis]: 'Redis'
};

const ENGINES = Object.values(DatabaseEngine);

interface CreateDatabaseDialogProps{
    projectId: number | null;
    isOpen: boolean;
    onClose: (isOpen: boolean) => void;
}

const CreateDatabaseDialog = ({ projectId, isOpen, onClose }: CreateDatabaseDialogProps) => {
    const [name, setName] = useState('');
    const [engine, setEngine] = useState<DatabaseEngine>(DatabaseEngine.Postgres);
    const [version, setVersion] = useState('');
    const create = useMutation(databaseRoutes.create);

    const reset = () => {
        setName('');
        setEngine(DatabaseEngine.Postgres);
        setVersion('');
    };

    const handleClose = () => {
        if(create.loading) return;
        reset();
        onClose(false);
    };

    const handleCreate = async () => {
        if(projectId === null || name.trim() === '') return;

        const body = { name: name.trim(), engine, version: version.trim() === '' ? undefined : version.trim() };
        const created = await create.run({ path: { projectId }, body }).then(() => true, () => false);

        if(!created) return;
        reset();
        onClose(false);
    };

    return (
        <Modal isOpen={isOpen} onOpenChange={(open) => { if(!open) handleClose(); }} title='New database'>
            <div className='flex flex-col gap-4'>
                <TextField value={name} onChange={setName} isDisabled={create.loading} validationBehavior='aria' fullWidth>
                    <Label>Name</Label>
                    <Input placeholder='my-database' autoComplete='off' />
                </TextField>

                <div className='flex flex-col gap-1.5'>
                    <Label>Engine</Label>
                    <Select
                        aria-label='Engine'
                        selectedKey={engine}
                        isDisabled={create.loading}
                        onSelectionChange={(key) => setEngine(key as DatabaseEngine)}
                    >
                        <Select.Trigger>
                            <Select.Value />
                            <Select.Indicator />
                        </Select.Trigger>

                        <Select.Popover>
                            <ListBox>
                                {ENGINES.map((value) => (
                                    <ListBoxItem key={value} id={value} textValue={ENGINE_LABEL[value]}>
                                        {ENGINE_LABEL[value]}
                                    </ListBoxItem>
                                ))}
                            </ListBox>
                        </Select.Popover>
                    </Select>
                </div>

                <TextField value={version} onChange={setVersion} isDisabled={create.loading} validationBehavior='aria' fullWidth>
                    <Label>Version (optional)</Label>
                    <Input placeholder='latest' autoComplete='off' />
                </TextField>

                {create.error !== undefined && <InlineError>{copy(create.error)}</InlineError>}

                <div className='flex justify-end gap-2'>
                    <Button variant='secondary' isDisabled={create.loading} onPress={handleClose}>Cancel</Button>
                    <Button isPending={create.loading} isDisabled={name.trim() === ''} onPress={() => { void handleCreate(); }}>
                        Create
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

interface ConnectionStringDialogProps{
    database: Database | null;
    onClose: () => void;
}

const ConnectionStringDialog = ({ database, onClose }: ConnectionStringDialogProps) => {
    const connectionString = useQuery(databaseRoutes.connectionString, database !== null && { path: { id: database.id } });

    return (
        <Modal
            isOpen={database !== null}
            onOpenChange={(isOpen) => { if(!isOpen) onClose(); }}
            title={database === null ? 'Connection string' : `Connection string · ${database.name}`}
        >
            <div className='flex flex-col gap-4'>
                {connectionString.loading && connectionString.data === null && <LinesSkeleton lines={2} />}

                {connectionString.data === null && connectionString.error !== undefined && (
                    <div className='flex flex-col gap-2'>
                        <InlineError>{copy(connectionString.error)}</InlineError>
                        <Button variant='secondary' onPress={connectionString.reload}>Try again</Button>
                    </div>
                )}

                {connectionString.data !== null && (
                    <ConnectionStringField value={connectionString.data.connectionString} />
                )}

                <div className='flex justify-end'>
                    <Button variant='secondary' onPress={onClose}>Close</Button>
                </div>
            </div>
        </Modal>
    );
};

interface RestoreDatabaseDialogProps{
    database: Database | null;
    onClose: () => void;
}

const RestoreDatabaseDialog = ({ database, onClose }: RestoreDatabaseDialogProps) => {
    const [backupId, setBackupId] = useState<string | null>(null);
    const restore = useMutation(databaseRoutes.restore, { invalidates: [databaseRoutes.listByProject] });

    const backups = database?.backups ?? [];

    const handleClose = () => {
        if(restore.loading) return;
        setBackupId(null);
        onClose();
    };

    const handleRestore = async () => {
        if(database === null || backupId === null) return;

        const restored = await restore.run({ path: { id: database.id }, body: { backupId } }).then(() => true, () => false);
        if(!restored) return;

        setBackupId(null);
        onClose();
    };

    return (
        <Modal
            isOpen={database !== null}
            onOpenChange={(isOpen) => { if(!isOpen) handleClose(); }}
            title={database === null ? 'Restore database' : `Restore ${database.name}`}
        >
            <div className='flex flex-col gap-4'>
                {backups.length === 0 ? (
                    <p className='text-muted'>This database has no backups yet.</p>
                ) : (
                    <div className='flex flex-col gap-1.5'>
                        <Label>Backup</Label>
                        <Select
                            aria-label='Backup'
                            selectedKey={backupId}
                            isDisabled={restore.loading}
                            onSelectionChange={(key) => setBackupId(String(key))}
                        >
                            <Select.Trigger>
                                <Select.Value>Select a backup</Select.Value>
                                <Select.Indicator />
                            </Select.Trigger>

                            <Select.Popover>
                                <ListBox>
                                    {backups.map((backup) => (
                                        <ListBoxItem key={backup.id} id={backup.id} textValue={formatDate(backup.createdAt)}>
                                            {formatDate(backup.createdAt)}
                                        </ListBoxItem>
                                    ))}
                                </ListBox>
                            </Select.Popover>
                        </Select>
                    </div>
                )}

                {restore.error !== undefined && <InlineError>{copy(restore.error)}</InlineError>}

                <div className='flex justify-end gap-2'>
                    <Button variant='secondary' isDisabled={restore.loading} onPress={handleClose}>Cancel</Button>
                    <Button
                        isPending={restore.loading}
                        isDisabled={backupId === null}
                        onPress={() => { void handleRestore(); }}
                    >
                        Restore
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

interface DeleteDatabaseDialogProps{
    database: Database | null;
    onClose: () => void;
}

const DeleteDatabaseDialog = ({ database, onClose }: DeleteDatabaseDialogProps) => (
    <DeleteConfirmDialog
        isOpen={database !== null}
        title='Delete database'
        description={database === null
            ? ''
            : `This permanently removes "${database.name}" and its backups. This action cannot be undone.`}
        endpoint={databaseRoutes.remove}
        entityId={database?.id ?? null}
        invalidates={[databaseRoutes.listByProject]}
        copy={copy}
        onClose={onClose}
    />
);

interface UninstallDialogProps{
    install: TemplateInstall | null;
    onClose: () => void;
}

const UninstallDialog = ({ install, onClose }: UninstallDialogProps) => (
    <DeleteConfirmDialog
        isOpen={install !== null}
        title='Uninstall template'
        description={install === null
            ? ''
            : `This permanently removes "${install.name}" and its services. This action cannot be undone.`}
        confirmLabel='Uninstall'
        endpoint={templateInstallRoutes.remove}
        entityId={install?.id ?? null}
        invalidates={[templateInstallRoutes.listByProject]}
        copy={copy}
        onClose={onClose}
    />
);

const LoadError = ({ title, error, onRetry }: { title: string; error: Error; onRetry: () => void }) => (
    <>
        <PageBar title='Applications' />
        <CenterState>
            <ErrorState title={title} description={copy(error) ?? ''} onRetry={onRetry} />
        </CenterState>
    </>
);

const Applications = () => {
    const navigate = useNavigate();
    const projects = useProjects();
    const [params, setParams] = useSearchParams();
    const [kind, setKind] = useState<KindFilter>('all');
    const [search, setSearch] = useState('');

    const projectList = projects.data ?? [];
    const requested = Number(params.get('project')) || null;
    // A project named in the address is read at once, beside the list that confirms it exists.
    const projectId = projects.data === null ? requested : pickProject(projects.data, requested)?.id ?? null;

    const selectProject = (id: number) => {
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set('project', String(id));
            return next;
        }, { replace: true });
    };

    // The resource stream refreshes these as their containers change, so none of them polls.
    const repositoriesQuery = useQuery(repositoryRoutes.mine);
    const databases = useQuery(databaseRoutes.listByProject, projectId !== null && { path: { projectId } });
    const installsQuery = useQuery(templateInstallRoutes.listByProject, projectId !== null && { path: { projectId } });

    const [createDatabaseOpen, setCreateDatabaseOpen] = useState(false);
    const [deleteAppTarget, setDeleteAppTarget] = useState<Repository | null>(null);
    const [connectionTarget, setConnectionTarget] = useState<Database | null>(null);
    const [restoreTarget, setRestoreTarget] = useState<Database | null>(null);
    const [deleteDatabaseTarget, setDeleteDatabaseTarget] = useState<Database | null>(null);
    const [uninstallTarget, setUninstallTarget] = useState<TemplateInstall | null>(null);

    const backup = useMutation(databaseRoutes.backup, { invalidates: [databaseRoutes.listByProject] });
    const operate = useMutation(templateInstallRoutes.operate, { invalidates: [templateInstallRoutes.listByProject] });
    const redeploy = useMutation(templateInstallRoutes.redeploy, { invalidates: [templateInstallRoutes.listByProject] });

    const operateInstall = (install: TemplateInstall, operation: TemplateInstallOperation) => {
        void operate.run({ path: { id: install.id }, body: { operation } }).catch(() => undefined);
    };

    const redeployInstall = (install: TemplateInstall) => {
        void redeploy.run({ path: { id: install.id } }).catch(() => undefined);
    };

    const handleBackup = (database: Database) => {
        void backup.run({ path: { id: database.id } }).catch(() => undefined);
    };

    if((projects.loading && projects.data === null) || (repositoriesQuery.loading && repositoriesQuery.data === null)){
        return <PageSkeleton actions={1} columns={5} />;
    }

    if(projects.error !== undefined && projects.data === null) return <LoadError title='Could not load projects' error={projects.error} onRetry={projects.reload} />;

    if(repositoriesQuery.error !== undefined && repositoriesQuery.data === null){
        return <LoadError title='Could not load applications' error={repositoriesQuery.error} onRetry={repositoriesQuery.reload} />;
    }

    const rows = buildRows(
        repositoriesQuery.data ?? [],
        projectId === null ? [] : databases.data ?? [],
        projectId === null ? [] : installsQuery.data ?? []
    );

    const query = search.trim().toLowerCase();
    const filtered = rows.filter((row) => (kind === 'all' || kindOf(row) === kind) && (query === '' || row.name.toLowerCase().includes(query)));
    const narrowed = query !== '' || kind !== 'all';

    const scopedLoading = projectId !== null && ((databases.loading && databases.data === null) || (installsQuery.loading && installsQuery.data === null));
    const scopedError = databases.error ?? installsQuery.error ?? backup.error ?? operate.error ?? redeploy.error;

    return (
        <>
            <ApplicationsHeader
                kind={kind}
                counts={countKinds(rows)}
                canAddDatabase={projectId !== null}
                onKindChange={setKind}
                onAddApplication={() => navigate('/repositories/create')}
                onAddCompose={() => navigate('/compose/create')}
                onAddDatabase={() => setCreateDatabaseOpen(true)}
                onInstallTemplate={() => navigate('/templates')}
            />

            <ApplicationsFilters
                projects={projectList}
                projectId={projectId}
                search={search}
                shown={filtered.length}
                total={rows.length}
                onProjectChange={selectProject}
                onSearchChange={setSearch}
            />

            {scopedError !== undefined && <InlineError className='border-b border-separator px-4 py-2'>{copy(scopedError)}</InlineError>}

            <PageBody variant='flush' fill>
                <ListPageShell
                    loading={scopedLoading}
                    skeleton={<TableSkeleton columns={5} />}
                    errorTitle='Could not load applications'
                    getErrorDescription={copy}
                    onRetry={databases.reload}
                    isEmpty={filtered.length === 0}
                    empty={{
                        title: narrowed ? 'No matches' : 'No applications yet',
                        description: narrowed
                            ? 'Try another search or show all applications.'
                            : 'Import a repository, deploy a compose stack, or install a template from the catalogue.',
                        action: narrowed ? undefined : (
                            <Button onPress={() => navigate('/repositories/create')}>
                                New application
                            </Button>
                        )
                    }}
                >
                    <ApplicationsList
                        rows={filtered}
                        onNavigate={navigate}
                        onDeleteApp={setDeleteAppTarget}
                        onConnectionString={setConnectionTarget}
                        onBackup={handleBackup}
                        onRestore={setRestoreTarget}
                        onDeleteDatabase={setDeleteDatabaseTarget}
                        onUninstall={setUninstallTarget}
                        onOperateInstall={operateInstall}
                        onRedeployInstall={redeployInstall}
                    />
                </ListPageShell>
            </PageBody>

            <CreateDatabaseDialog
                projectId={projectId}
                isOpen={createDatabaseOpen}
                onClose={setCreateDatabaseOpen}
            />

            <DeleteRepositoryDialog
                repository={deleteAppTarget}
                onClose={() => setDeleteAppTarget(null)}
            />

            <ConnectionStringDialog
                key={connectionTarget?.id ?? 'connection'}
                database={connectionTarget}
                onClose={() => setConnectionTarget(null)}
            />

            <RestoreDatabaseDialog
                database={restoreTarget}
                onClose={() => setRestoreTarget(null)}
            />

            <DeleteDatabaseDialog
                database={deleteDatabaseTarget}
                onClose={() => setDeleteDatabaseTarget(null)}
            />

            <UninstallDialog
                install={uninstallTarget}
                onClose={() => setUninstallTarget(null)}
            />
        </>
    );
};

export default Applications;
