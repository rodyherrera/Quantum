import { copyFor } from '@pollium/readable-react/errors/copy';
import { AuthErrors } from '@quantum/contracts/modules/auth/errors';
import { UserErrors } from '@quantum/contracts/modules/user/errors';

const expired = 'Your session has expired. Please sign in again.';

export const authCopy = copyFor(AuthErrors, {
    EmailOrPasswordIncorrect: 'Wrong email or password.',
    Disabled: 'This account is disabled.',
    Unauthorized: expired,
    InvalidToken: expired,
    Forbidden: 'You do not have permission to do this.',
    PasswordCurrentIncorrect: 'The current password is not correct.',
    PasswordsAreSame: 'The new password must be different from the current one.',
    PasswordConfirmMismatch: 'The passwords do not match.',
    UserNotFound: 'That account no longer exists.'
}).with(copyFor(UserErrors, {
    EmailAlreadyRegistered: 'This email is already registered.',
    UsernameAlreadyTaken: 'That username is taken. Try another one.'
}));

export const signUpErrorFields = {
    'User::EmailAlreadyRegistered': 'email',
    'User::UsernameAlreadyTaken': 'username',
    'Auth::PasswordConfirmMismatch': 'passwordConfirm'
} as const;
