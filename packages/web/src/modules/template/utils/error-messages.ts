import { copyFor } from '@pollium/readable-react/errors/copy';
import { TemplateErrors, TemplateInstallErrors } from '@quantum/contracts/modules/template/errors';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const templateCopy = copyFor(TemplateErrors, {
    NotFound: notFound('template'),
    Forbidden: forbidden('template'),
    SlugAlreadyTaken: 'That slug is already taken.'
}).with(copyFor(TemplateInstallErrors, {
    NotFound: notFound('installation'),
    Forbidden: forbidden('installation'),
    MissingInput: 'A required input is missing.',
    InvalidCompose: 'The compose file is not valid.',
    UnsupportedCompose: 'The compose file uses something Quantum cannot deploy.',
    NotCompose: 'This installation was not created from a compose file.',
    NotSourced: 'This stack does not come from a repository.',
    InvalidName: 'That name is not valid.',
    UnknownService: 'That service is not part of this installation.',
    UnsetVariable: 'A variable the compose file uses has no value.',
    ComposeFileNotFound: 'The repository has no compose file at that path.',
    InvalidSignature: 'The webhook signature did not match.'
}));
