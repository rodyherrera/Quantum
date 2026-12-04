import { useState } from 'react';
import { Star } from 'lucide-react';
import { compactCount, serviceCount } from '@/modules/template/utils/catalogue-groups';
import type { TemplateGroup } from '@/modules/template/utils/catalogue-groups';

const Pill = ({ children, grow = false }: { children: string; grow?: boolean }) => (
    <span className={`${grow ? 'min-w-0' : 'shrink-0'} truncate rounded-full border border-separator px-2 py-px text-[0.6875rem] text-muted`}>{children}</span>
);

/* The app's icon, else Dokploy's logo when the icon does not load, else its initial. */
export const TemplateLogo = ({ group }: { group: Pick<TemplateGroup, 'icon' | 'logo' | 'name'> }) => {
    const sources = [...new Set([group.icon, group.logo].filter((source): source is string => source !== null))];
    const [failed, setFailed] = useState(0);
    const source = sources[failed];

    return (
        <span aria-hidden='true' className='grid size-8 shrink-0 place-items-center overflow-hidden rounded-[0.4375rem] border border-separator bg-surface-tertiary font-semibold text-muted'>
            {source !== undefined
                ? <img key={source} src={source} alt='' loading='lazy' referrerPolicy='no-referrer' onError={() => setFailed(failed + 1)} className='size-5 object-contain' />
                : group.name.charAt(0).toUpperCase()}
        </span>
    );
};

interface TemplateCardProps{
    group: TemplateGroup;
    onOpen: () => void;
}

/* An app of the catalogue: what it is, how known, and how many ways it installs. */
const TemplateCard = ({ group, onOpen }: TemplateCardProps) => {
    const only = group.variants.length === 1 ? group.variants[0] : undefined;
    const services = only === undefined ? 0 : serviceCount(only);

    return (
        <button
            type='button'
            onClick={onOpen}
            className='flex min-w-0 flex-col gap-2.5 rounded-lg border border-separator bg-background p-3.5 text-left transition-colors hover:border-border hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-accent motion-reduce:transition-none'
        >
            <span className='flex min-w-0 items-center gap-2.5'>
                <TemplateLogo group={group} />
                <span className='flex min-w-0 flex-col'>
                    <span className='truncate font-semibold text-foreground'>{group.name}</span>
                    {group.stars > 0 && (
                        <span className='flex items-center gap-1 text-xs tabular-nums text-subtle'>
                            <Star aria-hidden='true' className='size-3' />
                            {compactCount(group.stars)}
                            <span className='sr-only'>stars</span>
                        </span>
                    )}
                </span>
            </span>

            <span className='line-clamp-2 min-h-[2.4em] text-muted'>{group.description ?? 'No description.'}</span>

            <span className='mt-auto flex min-w-0 items-center gap-1.5'>
                {group.tags.slice(0, 1).map((tag) => <Pill key={tag} grow>{tag}</Pill>)}
                {group.variants.length > 1 && <Pill>{`${group.variants.length} variants`}</Pill>}
                {services > 1 && <Pill>{`${services} services`}</Pill>}
            </span>
        </button>
    );
};

export default TemplateCard;
