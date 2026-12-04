import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const DeploymentErrors = defineErrors({
    domain: 'Deployment',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        OperationFailed: 500
    }
});

export type DeploymentErrorCode = ErrorCode<typeof DeploymentErrors>;
