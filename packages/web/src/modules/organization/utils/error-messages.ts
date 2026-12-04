import { copyFor } from '@pollium/readable-react/errors/copy';
import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const tenancyCopy = copyFor(TenancyErrors, {
    OrganizationNotFound: notFound('organization'),
    OrganizationForbidden: forbidden('organization'),
    OrganizationReconfigure: 'Your organization selection is out of date. Pick one of your organizations.',
    ProjectNotFound: notFound('project'),
    ProjectForbidden: forbidden('project'),
    ContextMissing: 'Pick an organization to continue.',
    InsufficientPermissions: 'You do not have permission to do this.',
    MembershipNotFound: notFound('membership'),
    MembershipAlreadyExists: 'That user is already a member of this organization.',
    MemberNotFound: notFound('member'),
    CannotRemoveOwner: 'The organization owner cannot be removed.',
    CannotDemoteOwner: 'The owner role cannot be changed.',
    UserNotFound: 'No Quantum user exists with that email.'
});
