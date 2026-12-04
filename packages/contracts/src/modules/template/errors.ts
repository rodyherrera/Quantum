import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const TemplateErrors = defineErrors({
    domain: 'Template',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        SlugAlreadyTaken: 409
    }
});

export type TemplateErrorCode = ErrorCode<typeof TemplateErrors>;

export const TemplateInstallErrors = defineErrors({
    domain: 'TemplateInstall',
    causes: {
        NotFound: 404,
        Forbidden: 403,
        MissingInput: 400,
        InvalidCompose: 400,
        UnsupportedCompose: 400,
        NotCompose: 400,
        NotSourced: 400,
        InvalidName: 400,
        UnknownService: 400,
        UnsetVariable: 400,
        ComposeFileNotFound: 400,
        InvalidSignature: 401
    }
});

export type TemplateInstallErrorCode = ErrorCode<typeof TemplateInstallErrors>;
