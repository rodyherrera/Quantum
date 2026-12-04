import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const UserErrors = defineErrors({
    domain: 'User',
    causes: {
        UsernameAlreadyTaken: 409,
        EmailAlreadyRegistered: 409
    }
});

export type UserErrorCode = ErrorCode<typeof UserErrors>;
