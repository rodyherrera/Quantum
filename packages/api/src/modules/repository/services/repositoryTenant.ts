import { AuthErrors } from '@quantum/contracts/modules/auth/errors';
import User from '@/modules/user/models/User';
import OrganizationMembership from '@/modules/organization/models/OrganizationMembership';
import { OrganizationRole } from '@quantum/contracts/modules/organization/domain';
import { UserRole } from '@quantum/contracts/modules/user/domain';
import type { Tenant } from '@/modules/organization/contracts/types/fastify';

const roleOf = (memberships: OrganizationMembership[], organizationId: number | null): OrganizationRole =>
    memberships.find((membership) => membership.organizationId === organizationId)?.role ?? OrganizationRole.Member;

/*
 * A socket names no organization, so it acts in none and reaches the apps of every organization the
 * user belongs to.
 */
export const repositoryTenantOf = async (userId: number): Promise<Tenant> => {
    const user = await User.findOneBy({ id: userId });
    if(!user) throw AuthErrors.Unauthorized();

    const memberships = await OrganizationMembership.find({ where: { userId } });

    return {
        organizationId: null,
        role: roleOf(memberships, user.defaultOrganizationId),
        organizationIds: [...new Set(memberships.map((membership) => membership.organizationId))],
        isPlatformAdmin: user.role === UserRole.Admin
    };
};
