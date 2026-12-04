import { useQuery } from '@pollium/readable-react/query/useQuery';
import { projectRoutes } from '@quantum/contracts/modules/project/routes';
import { useCurrentOrganizationId } from '@/modules/organization/hooks/use-current-organization-id';
import type { Project } from '@quantum/contracts/modules/project/domain';

/* The projects of the selected organization, one shared request for every component that lists them. */
export const useProjects = () => {
    const organizationId = useCurrentOrganizationId();
    return useQuery(projectRoutes.listByOrganization, organizationId !== null && { path: { orgId: organizationId } });
};

/* The project asked for when it exists, else the organization's default, else its first. */
export const pickProject = (projects: readonly Project[], requested?: number | null): Project | null =>
    projects.find((project) => project.id === requested)
        ?? projects.find((project) => project.isDefault)
        ?? projects[0]
        ?? null;
