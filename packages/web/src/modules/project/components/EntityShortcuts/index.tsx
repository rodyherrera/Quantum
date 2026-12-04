import { NavLink } from 'react-router-dom';
import { cn } from '@heroui/react';
import { useSidebarStore } from '@/shared/store/sidebar';
import { useProjects } from '@/modules/project/hooks/use-projects';
import { SidebarHeading } from '@/shared/components/layout/AppSidebar';
import { navItemClass } from '@/shared/components/layout/sidebar-classes';

const MAX = 8;

interface EntityShortcutsProps{
    projectId: number | null;
    links: { key: string; label: string; to: string }[];
}

/* The other applications of the open one's project, under its own sections in the sidebar. */
const EntityShortcuts = ({ projectId, links }: EntityShortcutsProps) => {
    const collapsed = useSidebarStore((state) => state.collapsed);
    const projects = useProjects();
    if(collapsed || links.length === 0) return null;

    const project = (projects.data ?? []).find((entry) => entry.id === projectId);

    return (
        <div className='hidden flex-col gap-px lg:flex'>
            <SidebarHeading label={project === undefined ? 'In this project' : `Other apps in ${project.name}`} collapsed={false} />

            {links.slice(0, MAX).map((link) => (
                <NavLink key={link.key} to={link.to} title={link.label} className={({ isActive }) => cn(navItemClass(isActive, false), 'lg:pl-[2.0625rem]')}>
                    <span className='truncate'>{link.label}</span>
                </NavLink>
            ))}
        </div>
    );
};

export default EntityShortcuts;
