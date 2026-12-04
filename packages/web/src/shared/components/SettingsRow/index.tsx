import { cn } from '@heroui/react';
import type { ReactNode } from 'react';

interface SettingsRowProps{
    title: ReactNode;
    description?: string;
    action?: ReactNode;
    /* The control's width, so the controls of a card line up on one edge. */
    actionClassName?: string;
    children?: ReactNode;
}

const SettingsRow = ({ title, description, action, actionClassName, children }: SettingsRowProps) => (
    <div className='px-4 py-3'>
        <div className='flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2'>
            <div className='flex min-w-0 flex-1 basis-56 flex-col gap-0.5'>
                <span className='font-medium text-foreground'>{title}</span>
                {description !== undefined && <span className='text-subtle'>{description}</span>}
            </div>

            {action !== undefined && <div className={cn('flex shrink-0 items-center gap-2', actionClassName)}>{action}</div>}
        </div>

        {children !== undefined && <div className='mt-3'>{children}</div>}
    </div>
);

export default SettingsRow;
