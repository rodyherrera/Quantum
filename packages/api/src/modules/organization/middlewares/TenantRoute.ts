import type { MiddlewareFn } from '@pollium/readable/http/middleware';
import { AuthErrors } from '@quantum/contracts/modules/auth/errors';
import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import { UserRole } from '@quantum/contracts/modules/user/domain';
import { OrganizationRole } from '@quantum/contracts/modules/organization/domain';
import Organization from '../models/Organization';
import OrganizationMembership from '../models/OrganizationMembership';

const positiveId = (raw: string | undefined): number | null => {
    if(raw === undefined) return null;
    const value = Number(raw);
    return Number.isInteger(value) && value > 0 ? value : null;
};

/*
 * Resolves the organization a request acts in: the `:orgId` param, the `x-organization-id` header, or the
 * user's default one. The memberships and the organization are read at once.
 */
export const TenantRoute: MiddlewareFn = async (req) => {
    if(!req.principal) throw AuthErrors.Unauthorized();
    const { user } = req.principal;
    const isPlatformAdmin = user.role === UserRole.Admin;

    const params = req.params as Record<string, string>;
    const paramOrgId = positiveId(params.orgId);
    const header = req.headers['x-organization-id'];
    const headerRaw = typeof header === 'string' && header !== '' ? header : undefined;
    const headerOrgId = positiveId(headerRaw);
    if(paramOrgId === null && headerRaw !== undefined && headerOrgId === null) throw TenancyErrors.OrganizationReconfigure();

    const explicitId = paramOrgId ?? headerOrgId;
    const fromHeader = paramOrgId === null;
    const targetId = explicitId ?? user.defaultOrganizationId;

    const [memberships, found] = await Promise.all([
        OrganizationMembership.find({ where: { userId: user.id } }),
        targetId === null ? null : Organization.findOneBy({ id: targetId })
    ]);
    const held = targetId === null
        ? undefined
        : memberships.find((membership) => membership.organizationId === targetId);

    let role: OrganizationRole;
    if(explicitId !== null){
        if(!held && !isPlatformAdmin){
            throw fromHeader ? TenancyErrors.OrganizationReconfigure() : TenancyErrors.OrganizationForbidden();
        }
        if(!found) throw fromHeader ? TenancyErrors.OrganizationReconfigure() : TenancyErrors.OrganizationNotFound();
        role = held?.role ?? (isPlatformAdmin ? OrganizationRole.Owner : OrganizationRole.Viewer);
    }else{
        if(targetId !== null && !found && !isPlatformAdmin) throw TenancyErrors.OrganizationReconfigure();
        role = held?.role
            ?? memberships[0]?.role
            ?? (isPlatformAdmin ? OrganizationRole.Owner : OrganizationRole.Member);
    }

    const organizationIds = [...new Set(memberships.map((membership) => membership.organizationId))];
    req.tenant = {
        organizationId: found?.id ?? null,
        role,
        organizationIds,
        isPlatformAdmin
    };
};
