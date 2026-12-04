import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const DockerErrors = defineErrors({
    domain: 'Docker',
    causes: {
        NotFound: 404,
        OperationFailed: 500
    }
});

export type DockerErrorCode = ErrorCode<typeof DockerErrors>;
