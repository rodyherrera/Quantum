import { useMutation } from '@pollium/readable-react/query/useMutation';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import type { Endpoint } from '@pollium/readable-contracts/routing';
import type { ErrorCopy } from '@pollium/readable-react/errors/copy';
import type { Rollback } from '@pollium/readable-react/query/data';

interface DeleteConfirmDialogProps{
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    /* A DELETE whose path names the entity as `:id`. */
    endpoint: Endpoint<never, unknown>;
    entityId: number | null;
    path?: Readonly<Record<string, string | number>>;
    /* The lists that are not above the entity's path, and so would not refresh on their own. */
    invalidates?: readonly Pick<Endpoint, 'path'>[];
    copy: ErrorCopy;
    optimistic?: () => Rollback | void;
    onClose: () => void;
    onRemoved?: () => void;
}

const DeleteConfirmDialog = ({
    isOpen,
    title,
    description,
    confirmLabel = 'Delete',
    endpoint,
    entityId,
    path,
    invalidates,
    copy,
    optimistic,
    onClose,
    onRemoved
}: DeleteConfirmDialogProps) => {
    const mutation = useMutation(endpoint, { invalidates, optimistic: () => optimistic?.() });

    const handleConfirm = async () => {
        if(entityId === null) return;

        const removed = await mutation.run({ path: { ...path, id: entityId } }).then(() => true, () => false);
        if(!removed) return;

        onClose();
        onRemoved?.();
    };

    return (
        <ConfirmDialog
            isOpen={isOpen}
            onOpenChange={(isOpen) => { if(!isOpen){ mutation.reset(); onClose(); } }}
            title={title}
            description={description}
            confirmLabel={confirmLabel}
            isPending={mutation.loading}
            error={copy(mutation.error)}
            onConfirm={() => { void handleConfirm(); }}
        />
    );
};

export default DeleteConfirmDialog;
