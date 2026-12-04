import { copyFor } from '@pollium/readable-react/errors/copy';
import { RegistryCredentialErrors } from '@quantum/contracts/modules/registry/errors';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const registryCopy = copyFor(RegistryCredentialErrors, {
    NotFound: notFound('registry credential'),
    Forbidden: forbidden('registry credential'),
    AlreadyExists: 'This organization already has credentials for that registry. Remove them first to replace them.',
    InvalidRegistry: 'Enter the registry host (for example ghcr.io), a username and a token.'
});
