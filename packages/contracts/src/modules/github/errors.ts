import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const GithubErrors = defineErrors({
    domain: 'Github',
    causes: {
        NotConfigured: 500,
        NotConnected: 404,
        ExchangeFailed: 502,
        AccountNotFound: 404,
        StateMismatch: 401
    }
});

export type GithubErrorCode = ErrorCode<typeof GithubErrors>;
