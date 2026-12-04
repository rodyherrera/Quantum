import { useEffect, useId, useState } from 'react';
import { cn } from '@heroui/react';
import { ChevronDown } from 'lucide-react';
import Collapse from '@/shared/components/Collapse';
import type { ReactNode } from 'react';

interface SettingsDisclosureProps{
    title: string;
    /* What the rows hold, read without opening them. */
    summary: string;
    /* Opens the rows, so a field that fails its check is never hidden. */
    invalid?: boolean;
    children: ReactNode;
}

/* A row of a settings card that folds the settings few people change behind one line. */
const SettingsDisclosure = ({ title, summary, invalid = false, children }: SettingsDisclosureProps) => {
    const [open, setOpen] = useState(invalid);
    const id = useId();

    useEffect(() => {
        if(invalid) setOpen(true);
    }, [invalid]);

    return (
        <div>
            <button
                type='button'
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen(!open)}
                className='flex min-h-14 w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-surface-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none'
            >
                <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
                    <span className='font-medium text-foreground'>{title}</span>
                    {!open && <span className='truncate font-mono text-xs text-subtle'>{summary}</span>}
                </span>
                <ChevronDown aria-hidden='true' className={cn('size-4 shrink-0 text-subtle transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
            </button>

            <Collapse show={open}>
                <div id={id} inert={!open} className='border-t border-separator bg-surface-secondary [&>*+*]:border-t [&>*+*]:border-separator [&>*]:pl-8'>
                    {children}
                </div>
            </Collapse>
        </div>
    );
};

export default SettingsDisclosure;
