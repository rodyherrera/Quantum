import { copyFor } from '@pollium/readable-react/errors/copy';
import { CodespaceErrors } from '@quantum/contracts/modules/codespace/errors';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const codespaceCopy = copyFor(CodespaceErrors, {
    NotFound: notFound('codespace'),
    Forbidden: forbidden('codespace'),
    ProvisionFailed: 'The codespace failed to provision. Try creating it again.',
    TargetNotReady: 'Deploy the application first; VS Code opens the files of its running containers.'
});
