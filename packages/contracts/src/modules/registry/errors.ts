import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const RegistryCredentialErrors = defineErrors({
    domain: 'RegistryCredential',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        AlreadyExists: 409,
        InvalidRegistry: 400
    }
});

export type RegistryCredentialErrorCode = ErrorCode<typeof RegistryCredentialErrors>;
