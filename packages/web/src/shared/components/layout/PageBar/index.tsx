import { Fragment } from 'react';
import { cn } from '@heroui/react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

export interface Crumb{
    label: string;
    to: string;
}

interface PageBarProps{
    title: string;
    trail?: Crumb[];
    children?: ReactNode;
    center?: ReactNode;
    actions?: ReactNode;
}

/*
 * The 44px bar on top of every page: where you are on the left, what you can do on the right.
 * Filters next to the title scroll, so on a narrow screen they give up their room before the title
 * does. A `center` filter belongs to the whole page and sits in the middle of the bar instead.
 */
const PageBar = ({ title, trail = [], children, center, actions }: PageBarProps) => (
    <header
        className={cn(
            'sticky top-0 z-20 flex h-[var(--bar-height)] shrink-0 items-center gap-2 border-b border-separator bg-background px-4',
            center !== undefined && 'md:grid md:grid-cols-[minmax(0,1fr)_minmax(12rem,22rem)_minmax(0,1fr)]'
        )}
    >
        <nav aria-label='Breadcrumb' className={cn('flex min-w-0 items-center gap-1.5', center !== undefined && 'max-md:hidden')}>
            {trail.map((crumb) => (
                <Fragment key={crumb.to}>
                    <Link
                        to={crumb.to}
                        className='-mx-1 truncate rounded px-1 font-medium text-muted transition-colors hover:bg-default hover:text-foreground motion-reduce:transition-none'
                    >
                        {crumb.label}
                    </Link>
                    <ChevronRight aria-hidden='true' className='size-3 shrink-0 text-subtle' />
                </Fragment>
            ))}

            <h1 className='min-w-[min(7rem,40vw)] truncate font-medium text-foreground'>{title}</h1>
        </nav>

        {children !== undefined && (
            <div className='ml-1.5 flex min-w-0 shrink-100 items-center gap-1 overflow-x-auto [scrollbar-width:none]'>{children}</div>
        )}

        {center !== undefined && <div className='min-w-0 flex-1'>{center}</div>}

        {actions !== undefined && <div className='ml-auto flex shrink-0 items-center gap-1.5 md:justify-self-end'>{actions}</div>}
    </header>
);

export default PageBar;
