import { copyFor } from '@pollium/readable-react/errors/copy';
import { DatabaseErrors } from '@quantum/contracts/modules/database/errors';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const databaseCopy = copyFor(DatabaseErrors, {
    NotFound: notFound('database'),
    Forbidden: forbidden('database'),
    NameAlreadyTaken: 'That name is already taken in this organization.',
    ProvisionFailed: 'The database failed to provision. Try creating it again.'
});
