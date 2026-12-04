import { In } from 'typeorm';
import type { MiddlewareFn } from '@pollium/readable/http/middleware';
import { AuthErrors } from '@quantum/contracts/modules/auth/errors';
import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import { UserRole } from '@quantum/contracts/modules/user/domain';
import { OrganizationRole } from '@quantum/contracts/modules/organization/domain';
import Project from '@/modules/project/models/Project';
import Organization from '../models/Organization';
import OrganizationMembership from '../models/OrganizationMembership';

const positiveId = (raw: string | undefined): number | null => {
    if(raw === undefined) return null;
    const value = Number(raw);
    return Number.isInteger(value) && value > 0 ? value : null;
};

const projectIdsIn = async (organizationIds: number[]): Promise<number[]> => {
    if(organizationIds.length === 0) return [];
    const projects = await Project.find({ where: { organizationId: In(organizationIds) }, select: { id: true } });
    return projects.map((project) => project.id);
};

/*
 * Resolves the organization a request acts in: the `:orgId` param, the `x-organization-id` header, or the
 * user's default one. The memberships, the organization and its projects are read at once.
 */
export const TenantRoute: MiddlewareFn = async (req) => {
    if(!req.principal) throw AuthErrors.Unauthorized();
    const { user } = req.principal;
    const isPlatformAdmin = user.role === UserRole.Admin;

    const params = req.params as Record<string, string>;
    const paramOrgId = positiveId(params.orgId);
    const projectId = positiveId(params.projectId);
    const header = req.headers['x-organization-id'];
    const headerRaw = typeof header === 'string' && header !== '' ? header : undefined;
    const headerOrgId = positiveId(headerRaw);
    if(paramOrgId === null && headerRaw !== undefined && headerOrgId === null) throw TenancyErrors.OrganizationReconfigure();

    const explicitId = paramOrgId ?? headerOrgId;
    const fromHeader = paramOrgId === null;
    const targetId = explicitId ?? user.defaultOrganizationId;

    const [memberships, found, targetProjectIds] = await Promise.all([
        OrganizationMembership.find({ where: { userId: user.id } }),
        targetId === null ? null : Organization.findOneBy({ id: targetId }),
        targetId === null ? null : projectIdsIn([targetId])
    ]);
    const atOrgLevel = targetId === null
        ? undefined
        : memberships.find((membership) => membership.organizationId === targetId && membership.projectId === null);

    let role: OrganizationRole;
    if(explicitId !== null){
        if(!atOrgLevel && !isPlatformAdmin){
            throw fromHeader ? TenancyErrors.OrganizationReconfigure() : TenancyErrors.OrganizationForbidden();
        }
        if(!found) throw fromHeader ? TenancyErrors.OrganizationReconfigure() : TenancyErrors.OrganizationNotFound();
        role = atOrgLevel?.role ?? (isPlatformAdmin ? OrganizationRole.Owner : OrganizationRole.Viewer);
        const override = projectId === null ? undefined : memberships.find((membership) => membership.projectId === projectId);
        if(override) role = override.role;
    }else{
        if(targetId !== null && !found && !isPlatformAdmin) throw TenancyErrors.OrganizationReconfigure();
        role = atOrgLevel?.role
            ?? memberships.find((membership) => membership.projectId === null)?.role
            ?? (isPlatformAdmin ? OrganizationRole.Owner : OrganizationRole.Member);
    }

    const organizationIds = [...new Set(memberships.map((membership) => membership.organizationId))];
    req.tenant = {
        organizationId: found?.id ?? null,
        projectId,
        role,
        organizationIds,
        projectIds: found ? targetProjectIds ?? [] : await projectIdsIn(organizationIds),
        isPlatformAdmin
    };
};
