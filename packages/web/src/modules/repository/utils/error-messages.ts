import { copyFor } from '@pollium/readable-react/errors/copy';
import { DeploymentErrors } from '@quantum/contracts/modules/deployment/errors';
import { RepositoryErrors } from '@quantum/contracts/modules/repository/errors';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const repositoryCopy = copyFor(RepositoryErrors, {
    NotFound: notFound('repository', 'This'),
    Forbidden: forbidden('repository', 'this'),
    AliasAlreadyTaken: 'That alias is already used by another repository.',
    InvalidSignature: 'The webhook signature is not valid.',
    OperationFailed: 'The operation could not be completed. Try again.',
    InvalidVolume: 'Volumes must be absolute paths inside the container, other than / and /app.'
});

export const deploymentCopy = copyFor(DeploymentErrors, {
    NotFound: notFound('deployment', 'This'),
    Forbidden: forbidden('deployment', 'this'),
    OperationFailed: 'The operation could not be completed. Try again.'
});

export const repositoryDetailCopy = repositoryCopy.with(deploymentCopy);
