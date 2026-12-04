import { useState } from 'react';
import { Button } from '@heroui/react';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import BoardSection from '@/shared/components/board/BoardSection';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import ListRow from '@/shared/components/list/ListRow';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import { isDatabaseTransient } from '@/modules/application/utils/status';
import { databaseCopy as copy } from '@/modules/database/utils/error-messages';
import { formatBytes } from '@/shared/utils/format-bytes';
import { formatAgo, formatDate } from '@/shared/utils/format-date';
import type { Database, DatabaseBackup } from '@quantum/contracts/modules/database/domain';

const REFRESHES = [databaseRoutes.listByProject, databaseRoutes.get];

/* Every backup of a database, newest first, each one a click away from being restored. */
const DatabaseBackups = ({ database }: { database: Database }) => {
    const [target, setTarget] = useState<DatabaseBackup | null>(null);
    const restore = useMutation(databaseRoutes.restore, { path: { id: database.id }, invalidates: REFRESHES });
    const backups = [...database.backups].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const busy = isDatabaseTransient(database.status);

    const confirm = async () => {
        if(target === null) return;
        const restored = await restore.run({ body: { backupId: target.id } }).then(() => true, () => false);
        if(restored) setTarget(null);
    };

    return (
        <BoardSection title='Backups' meta={backups.length === 0 ? undefined : `${backups.length} ${backups.length === 1 ? 'backup' : 'backups'}`} flush>
            {backups.length === 0 ? (
                <p className='border-t border-separator px-5 py-4 text-subtle'>No backups yet. Back up now from the bar, before a change you may want to undo.</p>
            ) : backups.map((backup) => (
                <ListRow key={backup.id} className='grid-cols-[minmax(0,1fr)_5rem_auto] px-5 first:border-t'>
                    <span className='flex min-w-0 items-baseline gap-2'>
                        <time dateTime={backup.createdAt} className='truncate font-medium text-foreground'>{formatDate(backup.createdAt)}</time>
                        <span className='hidden text-xs text-subtle sm:inline'>{formatAgo(backup.createdAt)}</span>
                    </span>
                    <span className='text-right tabular-nums text-muted'>{formatBytes(backup.sizeBytes)}</span>
                    <Button size='sm' variant='secondary' isDisabled={busy} onPress={() => setTarget(backup)}>Restore</Button>
                </ListRow>
            ))}

            <ConfirmDialog
                isOpen={target !== null}
                onOpenChange={(isOpen) => { if(!isOpen){ restore.reset(); setTarget(null); } }}
                title={`Restore ${database.name}`}
                description={target === null ? '' : `This replaces everything ${database.name} holds now with the backup of ${formatDate(target.createdAt)}.`}
                confirmLabel='Restore'
                isPending={restore.loading}
                error={copy(restore.error)}
                onConfirm={() => { void confirm(); }}
            />
        </BoardSection>
    );
};

export default DatabaseBackups;
