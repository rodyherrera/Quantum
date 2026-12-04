import { useEffect } from 'react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { organizationRoutes } from '@quantum/contracts/modules/organization/routes';
import { useCurrentOrganizationId } from '@/modules/organization/hooks/use-current-organization-id';
import { useTenantStore } from '@/shared/store/tenant';
import type { Organization } from '@quantum/contracts/modules/organization/domain';

export interface Tenancy{
    organizations: Organization[];
    current: Organization | null;
    loading: boolean;
    error: Error | undefined;
    reload: () => void;
}

const matchCurrent = (organizations: Organization[], organizationId: number | null): Organization | null =>
    organizations.find((organization) => organization.id === organizationId) ?? organizations[0] ?? null;

export const useTenancy = (): Tenancy => {
    const organizationId = useCurrentOrganizationId();
    const setOrganizationId = useTenantStore((state) => state.setOrganizationId);

    const list = useQuery(organizationRoutes.list);
    const organizations = list.data ?? [];
    const current = matchCurrent(organizations, organizationId);

    useEffect(() => {
        if(current !== null && current.id !== organizationId) setOrganizationId(current.id);
    }, [current, organizationId, setOrganizationId]);

    return {
        organizations,
        current,
        loading: list.loading && list.data === null,
        error: list.error,
        reload: list.reload
    };
};
