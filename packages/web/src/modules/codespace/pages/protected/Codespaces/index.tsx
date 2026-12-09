import { useState } from 'react';
import { TableSkeleton } from '@/shared/components/skeletons';
import { Button } from '@heroui/react';
import { Trash2 } from 'lucide-react';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import ListRow from '@/shared/components/list/ListRow';
import ListPageShell from '@/shared/components/ListPageShell';
import DeleteConfirmDialog from '@/shared/components/DeleteConfirmDialog';
import StatusText from '@/shared/components/StatusText';
import CreateCodespaceDialog from '@/modules/codespace/components/CreateCodespaceDialog';
import CodespaceAccessDialog from '@/modules/codespace/components/CodespaceAccessDialog';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { codespaceRoutes } from '@quantum/contracts/modules/codespace/routes';
import { codespaceStatusColor, codespaceStatusLabel, isCodespaceTransient } from '@/modules/codespace/utils/status';
import { codespaceCopy as copy } from '@/modules/codespace/utils/error-messages';
import { formatBytes } from '@/shared/utils/format-bytes';
import { formatDate, formatDay } from '@/shared/utils/format-date';
import type { Codespace } from '@quantum/contracts/modules/codespace/domain';

const COLUMNS = 'grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[minmax(0,1fr)_7.5rem_minmax(0,14rem)_3.5rem_auto]';

const resourcesOf = (codespace: Codespace): string =>
    `${codespace.cpuCores} CPU · ${formatBytes(codespace.memoryMb * 1024 * 1024)} memory · ${codespace.diskGb} GB disk`;

interface DeleteCodespaceDialogProps{
    codespace: Codespace | null;
    onClose: () => void;
}

const DeleteCodespaceDialog = ({ codespace, onClose }: DeleteCodespaceDialogProps) => (
    <DeleteConfirmDialog
        isOpen={codespace !== null}
        title='Delete codespace'
        description={codespace === null
            ? ''
            : `This permanently removes "${codespace.name}" and its container. This action cannot be undone.`}
        endpoint={codespaceRoutes.remove}
        entityId={codespace?.id ?? null}
        invalidates={[codespaceRoutes.list]}
        copy={copy}
        onClose={onClose}
    />
);

interface CodespaceRowProps{
    codespace: Codespace;
    onAccess: (codespace: Codespace) => void;
    onDelete: (codespace: Codespace) => void;
}

const CodespaceRow = ({ codespace, onAccess, onDelete }: CodespaceRowProps) => (
    <ListRow className={COLUMNS}>

        <span className='min-w-0 truncate'>
            <span className='font-medium text-foreground'>{codespace.name}</span>
            <span className='ml-2 hidden text-subtle sm:inline'>{resourcesOf(codespace)}</span>
        </span>

        <StatusText color={codespaceStatusColor(codespace.status)} label={codespaceStatusLabel(codespace.status)} />

        <span title={codespace.accessUrl ?? undefined} className='hidden truncate font-mono text-xs text-muted md:block'>
            {codespace.accessUrl ?? '—'}
        </span>

        <time dateTime={codespace.createdAt} title={formatDate(codespace.createdAt)} className='hidden text-right text-xs tabular-nums text-subtle md:block'>
            {formatDay(codespace.createdAt)}
        </time>

        <span className='flex items-center justify-end gap-1'>
            <Button size='sm' variant='secondary' isDisabled={isCodespaceTransient(codespace.status)} onPress={() => onAccess(codespace)}>
                Access
            </Button>
            <Button isIconOnly size='sm' variant='ghost' aria-label={`Delete ${codespace.name}`} onPress={() => onDelete(codespace)}>
                <Trash2 aria-hidden='true' />
            </Button>
        </span>
    </ListRow>
);

const Codespaces = () => {
    // A codespace that is still starting is asked about until it settles; nothing else tells when it does.
    const codespaces = useQuery(codespaceRoutes.list, {}, {
        pollMs: (data) => data?.some((codespace) => isCodespaceTransient(codespace.status)) ? 5000 : false
    });

    const [createOpen, setCreateOpen] = useState(false);
    const [accessTarget, setAccessTarget] = useState<Codespace | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Codespace | null>(null);

    const newCodespace = (
        <Button size='sm' aria-label='New codespace' onPress={() => setCreateOpen(true)}>
            <span className='sm:hidden'>New</span>
            <span className='hidden sm:inline'>New codespace</span>
        </Button>
    );

    return (
        <>
            <PageBar title='Codespaces' actions={newCodespace} />

            <PageBody variant='flush' fill>
                <ListPageShell
                    loading={codespaces.loading && codespaces.data === null}
                    skeleton={<TableSkeleton columns={3} />}
                    error={codespaces.error}
                    errorTitle='Could not load codespaces'
                    getErrorDescription={copy}
                    onRetry={codespaces.reload}
                    isEmpty={(codespaces.data ?? []).length === 0}
                    empty={{
                        title: 'No codespaces yet',
                        description: 'Create one to get a cloud dev environment in your organization.',
                        action: (
                            <Button onPress={() => setCreateOpen(true)}>
                                New codespace
                            </Button>
                        )
                    }}
                >
                    <div>
                        {(codespaces.data ?? []).map((codespace) => (
                            <CodespaceRow key={codespace.id} codespace={codespace} onAccess={setAccessTarget} onDelete={setDeleteTarget} />
                        ))}
                    </div>
                </ListPageShell>
            </PageBody>

            <CreateCodespaceDialog isOpen={createOpen} onClose={setCreateOpen} />

            <CodespaceAccessDialog
                key={accessTarget?.id ?? 'access'}
                codespace={accessTarget}
                onClose={() => setAccessTarget(null)}
            />

            <DeleteCodespaceDialog
                codespace={deleteTarget}
                onClose={() => setDeleteTarget(null)}
            />
        </>
    );
};

export default Codespaces;
