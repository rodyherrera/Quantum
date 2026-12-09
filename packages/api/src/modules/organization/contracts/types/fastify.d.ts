import type { OrganizationRole } from '@quantum/contracts/modules/organization/domain';

export interface Tenant{
    organizationId: number | null;
    role: OrganizationRole;
    organizationIds: number[];
    isPlatformAdmin: boolean;
}

declare module 'fastify'{
    interface FastifyRequest{
        tenant?: Tenant;
    }
}
