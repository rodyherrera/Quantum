import { copyFor } from '@pollium/readable-react/errors/copy';
import { GithubErrors } from '@quantum/contracts/modules/github/errors';

export const githubCopy = copyFor(GithubErrors, {
    NotConfigured: 'GitHub integration is not configured on this server.',
    NotConnected: 'Your GitHub account is not connected yet.',
    ExchangeFailed: 'We could not complete the connection with GitHub.',
    AccountNotFound: 'That GitHub account no longer exists.',
    StateMismatch: 'That GitHub connection request expired. Please try again.'
});
