import type { AppCopy } from '@pollium/readable-react/errors/copy';

/* What any module may meet: Readable's own refusals, and what the api answers for every module. */
export const appCopy: AppCopy = {
    offline: 'We cannot reach the server. Check your connection and try again.',
    unknown: 'Something went wrong',
    codes: {
        'Auth::Unauthorized': 'Your session has expired. Please sign in again.',
        'Auth::InvalidToken': 'Your session has expired. Please sign in again.',
        'RateLimit::TooManyRequests': 'Too many attempts. Wait a moment and try again.',
        'Request::InvalidId': 'That link is not valid.',
        'Request::InvalidPagination': 'That page does not exist.',
        'Request::FileMissing': 'Choose a file to upload.',
        'Request::FileTooLarge': 'That file is too large.',
        'Request::ValidationFailed': 'Some fields are not valid. Check them and try again.',
        'Request::NotFound': 'That no longer exists.',
        'Request::Malformed': 'The request could not be read. Try again.',
        'Request::BodyTooLarge': 'That is too large to send.',
        'Server::Internal': 'Something went wrong on the server. Try again.',
        'Database::UniqueViolation': 'That already exists.',
        'Database::ForeignKeyViolation': 'Something else still depends on this.',
        'Database::NotNullViolation': 'A required value is missing.',
        'Tenancy::OrganizationReconfigure': 'Your organization selection is out of date. Pick one of your organizations.',
        'Tenancy::ContextMissing': 'Pick an organization to continue.',
        'Tenancy::InsufficientPermissions': 'You do not have permission to do this.'
    }
};
