import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import type { Tenant } from '@/modules/organization/contracts/types/fastify';

export const assertOrg = (tenant: Tenant, organizationId: number, fail: () => Error): void => {
    if(!tenant.isPlatformAdmin && !tenant.organizationIds.includes(organizationId)) throw fail();
};

/*
 * The organizations whose apps a request reaches: the one it acts in, so a role held there is never
 * spent on another organization's apps, or every one the user belongs to when it names none.
 */
export const reachOf = (tenant: Tenant): number[] =>
    tenant.organizationId === null ? tenant.organizationIds : [tenant.organizationId];

export const assertReach = (tenant: Tenant, organizationId: number | null, fail: () => Error): void => {
    if(tenant.isPlatformAdmin) return;
    if(organizationId === null || !reachOf(tenant).includes(organizationId)) throw fail();
};

/* The organization a new app goes in: the one the request acts in. */
export const actingOrganizationId = (tenant: Tenant): number => {
    if(tenant.organizationId === null) throw TenancyErrors.OrganizationNotFound();
    return tenant.organizationId;
};
