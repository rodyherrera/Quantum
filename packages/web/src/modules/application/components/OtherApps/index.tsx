import { NavLink } from 'react-router-dom';
import { cn } from '@heroui/react';
import { useSidebarStore } from '@/shared/store/sidebar';
import { SidebarHeading } from '@/shared/components/layout/AppSidebar';
import { navItemClass } from '@/shared/components/layout/sidebar-classes';
import type { EntityLink } from '@/app/navigation/use-entity-nav';

const MAX = 8;

/* The organization's other applications, under the open one's own sections in the sidebar. */
const OtherApps = ({ links }: { links: EntityLink[] }) => {
    const collapsed = useSidebarStore((state) => state.collapsed);
    if(collapsed || links.length === 0) return null;

    return (
        <div className='hidden flex-col gap-px lg:flex'>
            <SidebarHeading label='Other apps' collapsed={false} />

            {links.slice(0, MAX).map((link) => (
                <NavLink key={link.key} to={link.to} title={link.label} className={({ isActive }) => cn(navItemClass(isActive, false), 'lg:pl-[2.0625rem]')}>
                    <span className='truncate'>{link.label}</span>
                </NavLink>
            ))}
        </div>
    );
};

export default OtherApps;
