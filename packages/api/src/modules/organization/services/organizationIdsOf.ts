import OrganizationMembership from '../models/OrganizationMembership';

/* Every organization the user belongs to. */
export const organizationIdsOf = async (userId: number): Promise<number[]> => {
    const memberships = await OrganizationMembership.find({ where: { userId }, select: { organizationId: true } });
    return [...new Set(memberships.map((membership) => membership.organizationId))];
};
