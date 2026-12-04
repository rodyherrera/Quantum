import { defineErrors, GatewayErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const RepositoryErrors = defineErrors({
    domain: 'Repository',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        AliasAlreadyTaken: 409,
        InvalidSignature: 401,
        OperationFailed: 500,
        InvalidVolume: 400
    }
});

export type RepositoryErrorCode = ErrorCode<typeof RepositoryErrors>;

/* Readable's own gateway table, with the cause a terminal answers before its session is joined. */
export const TerminalGatewayErrors = defineErrors({
    domain: GatewayErrors.domain,
    causes: { ...GatewayErrors.causes, NotJoined: 409 }
});
