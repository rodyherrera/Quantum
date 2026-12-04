import DeleteConfirmDialog from '@/shared/components/DeleteConfirmDialog';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { repositoryCopy } from '@/modules/repository/utils/error-messages';
import { displayName } from '@/modules/repository/utils/repository-display';
import type { Repository } from '@quantum/contracts/modules/repository/domain';

interface DeleteRepositoryDialogProps{
    repository: Repository | null;
    onClose: () => void;
    onRemoved?: () => void;
}

/* The one way an application is deleted, from its row in the list or from its own settings. */
const DeleteRepositoryDialog = ({ repository, onClose, onRemoved }: DeleteRepositoryDialogProps) => (
    <DeleteConfirmDialog
        isOpen={repository !== null}
        title='Delete application'
        description={repository === null
            ? ''
            : `This permanently removes "${displayName(repository)}" and its deployments. This action cannot be undone.`}
        endpoint={repositoryRoutes.remove}
        entityId={repository?.id ?? null}
        invalidates={[repositoryRoutes.mine]}
        copy={repositoryCopy}
        onClose={onClose}
        onRemoved={onRemoved}
    />
);

export default DeleteRepositoryDialog;
