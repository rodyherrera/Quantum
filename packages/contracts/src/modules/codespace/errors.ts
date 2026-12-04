import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const CodespaceErrors = defineErrors({
    domain: 'Codespace',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        ProvisionFailed: 500,
        TargetNotReady: 409
    }
});

export type CodespaceErrorCode = ErrorCode<typeof CodespaceErrors>;
