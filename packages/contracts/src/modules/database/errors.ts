import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const DatabaseErrors = defineErrors({
    domain: 'Database',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        NameAlreadyTaken: 409,
        ProvisionFailed: 500
    }
});

export type DatabaseErrorCode = ErrorCode<typeof DatabaseErrors>;
