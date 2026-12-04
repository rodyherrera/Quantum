import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const AuthErrors = defineErrors({
    domain: 'Auth',
    causes: {
        EmailOrPasswordIncorrect: 401,
        Disabled: 403,
        Unauthorized: 401,
        InvalidToken: 401,
        Forbidden: 403,
        PasswordCurrentIncorrect: 400,
        PasswordsAreSame: 400,
        PasswordConfirmMismatch: 400,
        UserNotFound: 404
    }
});

export type AuthErrorCode = ErrorCode<typeof AuthErrors>;
