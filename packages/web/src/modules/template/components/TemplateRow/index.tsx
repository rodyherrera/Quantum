import { cn } from '@heroui/react';
import { CircleCheck, Layers, Star } from 'lucide-react';
import TemplateLogo from '@/modules/template/components/TemplateLogo';
import { compactCount, serviceCount } from '@/modules/template/utils/catalogue-groups';
import type { TemplateGroup } from '@/modules/template/utils/catalogue-groups';

/* How much an install brings: a bar per container, or the number of ways it installs. */
const Shape = ({ group }: { group: TemplateGroup }) => {
    if(group.variants.length > 1){
        const label = `${group.variants.length} variants`;
        return (
            <span title={label} className='hidden items-center gap-1.5 tabular-nums text-subtle @4xl/list:flex'>
                <Layers aria-hidden='true' className='size-3.5' />
                {group.variants.length}
                <span className='sr-only'> variants</span>
            </span>
        );
    }

    const services = serviceCount(group.variants[0]!);
    return (
        <span title={`${services} ${services === 1 ? 'service' : 'services'}`} className='hidden items-center gap-1.5 tabular-nums text-subtle @4xl/list:flex'>
            <span aria-hidden='true' className='flex gap-0.5'>
                {Array.from({ length: Math.min(services, 10) }, (_, index) => <span key={index} className='h-2.5 w-[3px] rounded-[1px] bg-current opacity-70' />)}
            </span>
            {services}
            <span className='sr-only'>{services === 1 ? ' service' : ' services'}</span>
        </span>
    );
};

interface TemplateRowProps{
    group: TemplateGroup;
    installed: boolean;
    selected: boolean;
    onOpen: () => void;
}

/* An app of the catalogue on one line: what it is, its shelf, what it installs and how known it is. */
const TemplateRow = ({ group, installed, selected, onOpen }: TemplateRowProps) => (
    <button
        type='button'
        onClick={onOpen}
        aria-current={selected || undefined}
        className={cn(
            'grid h-11 w-full shrink-0 grid-cols-[1.5rem_minmax(0,1fr)_3rem] items-center gap-3 border-b border-separator px-4 text-left transition-colors hover:bg-default focus-visible:bg-default focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent motion-reduce:transition-none',
            '@lg/list:grid-cols-[1.5rem_minmax(7rem,11rem)_minmax(0,1fr)_3rem] @4xl/list:grid-cols-[1.5rem_minmax(7rem,11rem)_minmax(0,1fr)_8rem_4.5rem_3rem]',
            selected && 'bg-default'
        )}
    >
        <TemplateLogo group={group} />

        <span className='flex min-w-0 items-center gap-1.5'>
            <span className='truncate font-medium text-foreground'>{group.name}</span>
            {installed && <CircleCheck aria-label='Installed' className='size-3.5 shrink-0 text-success' />}
        </span>

        <span className='hidden truncate text-muted @lg/list:block'>{group.description}</span>
        <span className='hidden truncate text-subtle @4xl/list:block'>{group.shelves[0]}</span>
        <Shape group={group} />

        <span className='flex items-center justify-end gap-1 text-xs tabular-nums text-subtle'>
            {group.stars > 0 && (
                <>
                    <Star aria-hidden='true' className='size-3' />
                    {compactCount(group.stars)}
                    <span className='sr-only'> stars</span>
                </>
            )}
        </span>
    </button>
);

export default TemplateRow;
