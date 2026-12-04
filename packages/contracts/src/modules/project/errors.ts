import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const ProjectErrors = defineErrors({
    domain: 'Project',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        SlugAlreadyTaken: 409
    }
});

export type ProjectErrorCode = ErrorCode<typeof ProjectErrors>;
