import { fetchQuery } from '@pollium/readable-react/query/useQuery';
import { getData, setData } from '@pollium/readable-react/query/data';
import { prefetchPage } from '@pollium/readable-react/pages/prefetch';
import { organizationRoutes } from '@quantum/contracts/modules/organization/routes';
import { useTenantStore } from '@/shared/store/tenant';
import type { Guard } from '@pollium/readable-react/pages/guards';
import type { Organization } from '@quantum/contracts/modules/organization/domain';

export const ONBOARDING = '/onboarding';

/* Keeps the selected organization one the user still belongs to, so no call is sent for one they left. */
const keepCurrent = (organizations: Organization[]) => {
    const { currentOrganizationId, setOrganizationId } = useTenantStore.getState();
    if(organizations.some((organization) => organization.id === currentOrganizationId)) return;

    setOrganizationId(organizations[0].id);
    setData(organizationRoutes.list, {}, organizations);
};

const verdictFor = (organizations: Organization[], path: string): string | null => {
    if(organizations.length === 0) return ONBOARDING;

    keepCurrent(organizations);
    return path === ONBOARDING ? '/applications' : null;
};

/*
 * Every protected page belongs to an organization, so a user without one goes to create it first. The
 * list is read once and remembered; while it is on its way the page's own code loads beside it, and a
 * list that cannot load lets the page through to tell what failed.
 */
export const organizationGuard: Guard = ({ path }) => {
    const known = getData(organizationRoutes.list);
    if(known !== undefined) return verdictFor(known, path);

    void prefetchPage(path);
    return fetchQuery(organizationRoutes.list).then((organizations) => verdictFor(organizations, path), () => null);
};
