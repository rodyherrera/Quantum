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
    /* The organization's other applications, so a neighbour is one click away. */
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
 * sections, then the organization's other applications. Everywhere else this answers null and the
 * sidebar keeps the dashboard's sections.
 */
export const useEntityNav = (): EntityNav | null => {
    const { pathname } = useLocation();
    const repositoryId = REPOSITORY.exec(pathname)?.[1];
    const installId = INSTALL.exec(pathname)?.[1];
    const databaseId = DATABASE.exec(pathname)?.[1];

    // The page on screen reads the same record, so this comes from the cache it already filled.
    const install = useQuery(templateInstallRoutes.get, installId !== undefined && { path: { id: Number(installId) } });

    const inside = repositoryId !== undefined || installId !== undefined || databaseId !== undefined;
    const repositories = useQuery(repositoryRoutes.mine, inside && {});
    const installs = useQuery(templateInstallRoutes.list, inside && {});
    const databases = useQuery(databaseRoutes.list, inside && {});

    if(!inside) return null;

    const others: EntityLink[] = [
        ...(repositories.data ?? [])
            .filter((entry) => String(entry.id) !== repositoryId)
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

    return { groups: [BACK, items], others };
};
