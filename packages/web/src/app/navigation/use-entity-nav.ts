import { useLocation } from 'react-router-dom';
import { ArrowLeft, Boxes, Braces, FileCode2, LayoutDashboard, Rocket, ScrollText, SlidersHorizontal, SquareTerminal } from 'lucide-react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import type { NavGroup } from '@/shared/contracts/navigation';

const REPOSITORY = /^\/repositories\/(\d+)(?:\/|$)/;
const INSTALL = /^\/installs\/(\d+)(?:\/|$)/;
const DATABASE = /^\/databases\/(\d+)(?:\/|$)/;

export interface EntityLink{
    key: string;
    label: string;
    to: string;
}

export interface EntityNav{
    groups: NavGroup[];
    projectId: number | null;
    /* The other applications of the same project, so a neighbour is one click away. */
    others: EntityLink[];
}

const BACK: NavGroup = { items: [{ label: 'Applications', to: '/applications', icon: ArrowLeft }] };

const repositoryItems = (id: string): NavGroup => ({
    items: [
        { label: 'Overview', to: `/repositories/${id}/overview`, icon: LayoutDashboard },
        { label: 'Deployments', to: `/repositories/${id}/deployments`, icon: Rocket },
        { label: 'Environment', to: `/repositories/${id}/environment-variables`, icon: Braces },
        { label: 'Logs', to: `/repositories/${id}/logs`, icon: ScrollText },
        { label: 'Shell', to: `/repositories/${id}/shell`, icon: SquareTerminal },
        { label: 'Settings', to: `/repositories/${id}/settings`, icon: SlidersHorizontal }
    ]
});

const installItems = (id: string, compose: boolean): NavGroup => ({
    items: [
        { label: 'Overview', to: `/installs/${id}/overview`, icon: LayoutDashboard },
        { label: 'Services', to: `/installs/${id}/services`, icon: Boxes },
        { label: 'Environment', to: `/installs/${id}/environment`, icon: Braces },
        { label: 'Logs', to: `/installs/${id}/logs`, icon: ScrollText },
        { label: 'Shell', to: `/installs/${id}/shell`, icon: SquareTerminal },
        ...(compose ? [{ label: 'Compose', to: `/installs/${id}/compose`, icon: FileCode2 }] : []),
        { label: 'Settings', to: `/installs/${id}/settings`, icon: SlidersHorizontal }
    ]
});

const databaseItems = (id: string): NavGroup => ({
    items: [{ label: 'Overview', to: `/databases/${id}/overview`, icon: LayoutDashboard }]
});

/*
 * Inside an application the sidebar is that application's navigation: back to the list, its own
 * sections, then its neighbours in the project. Everywhere else this answers null and the sidebar
 * keeps the dashboard's sections.
 */
export const useEntityNav = (): EntityNav | null => {
    const { pathname } = useLocation();
    const repositoryId = REPOSITORY.exec(pathname)?.[1];
    const installId = INSTALL.exec(pathname)?.[1];
    const databaseId = DATABASE.exec(pathname)?.[1];

    // The page on screen reads the same records, so these come from the cache it already filled.
    const repository = useQuery(repositoryRoutes.get, repositoryId !== undefined && { path: { id: Number(repositoryId) } });
    const install = useQuery(templateInstallRoutes.get, installId !== undefined && { path: { id: Number(installId) } });
    const database = useQuery(databaseRoutes.get, databaseId !== undefined && { path: { id: Number(databaseId) } });
    const projectId = (repositoryId !== undefined ? repository.data?.projectId : installId !== undefined ? install.data?.projectId : database.data?.projectId) ?? null;

    const repositories = useQuery(repositoryRoutes.mine, projectId !== null && {});
    const installs = useQuery(templateInstallRoutes.listByProject, projectId !== null && { path: { projectId } });
    const databases = useQuery(databaseRoutes.listByProject, projectId !== null && { path: { projectId } });

    if(repositoryId === undefined && installId === undefined && databaseId === undefined) return null;

    const others: EntityLink[] = projectId === null ? [] : [
        ...(repositories.data ?? [])
            .filter((entry) => entry.projectId === projectId && String(entry.id) !== repositoryId)
            .map((entry) => ({ key: `repository-${entry.id}`, label: entry.alias, to: `/repositories/${entry.id}/overview` })),
        ...(installs.data ?? [])
            .filter((entry) => String(entry.id) !== installId)
            .map((entry) => ({ key: `install-${entry.id}`, label: entry.name, to: `/installs/${entry.id}/overview` })),
        ...(databases.data ?? [])
            .filter((entry) => String(entry.id) !== databaseId)
            .map((entry) => ({ key: `database-${entry.id}`, label: entry.name, to: `/databases/${entry.id}/overview` }))
    ].sort((a, b) => a.label.localeCompare(b.label));

    const items = repositoryId !== undefined
        ? repositoryItems(repositoryId)
        : installId !== undefined
            ? installItems(installId, install.data !== null && install.data.compose !== null)
            : databaseItems(databaseId!);

    return { groups: [BACK, items], projectId, others };
};
