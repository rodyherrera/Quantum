import { useState } from 'react';
import { cn } from '@heroui/react';
import type { TemplateGroup } from '@/modules/template/utils/catalogue-groups';

const SIZE = {
    sm: { box: 'size-6 rounded-md text-[0.625rem]', image: 'size-4' },
    lg: { box: 'size-10 rounded-[0.5625rem] text-sm', image: 'size-7' }
} as const;

interface TemplateLogoProps{
    group: Pick<TemplateGroup, 'icon' | 'logo' | 'name'>;
    size?: keyof typeof SIZE;
}

/*
 * The app's icon, else Dokploy's logo, over its initial. The initial stays until an image has loaded,
 * so a slow or broken icon never leaves an empty tile. A loaded logo sits on white in either theme,
 * since most are drawn dark.
 */
const TemplateLogo = ({ group, size = 'sm' }: TemplateLogoProps) => {
    const sources = [...new Set([group.icon, group.logo].filter((source): source is string => source !== null))];
    const [failed, setFailed] = useState(0);
    const [loaded, setLoaded] = useState<string | null>(null);
    const source = sources[failed];
    const shown = source !== undefined && loaded === source;

    return (
        <span aria-hidden='true' className={cn('relative grid shrink-0 place-items-center overflow-hidden border border-separator font-semibold text-muted', shown ? 'bg-white' : 'bg-surface-tertiary', SIZE[size].box)}>
            {!shown && group.name.charAt(0).toUpperCase()}
            {source !== undefined && (
                <img
                    key={source}
                    src={source}
                    alt=''
                    loading='lazy'
                    referrerPolicy='no-referrer'
                    onLoad={() => setLoaded(source)}
                    onError={() => setFailed(failed + 1)}
                    className={cn('object-contain', SIZE[size].image, !shown && 'absolute opacity-0')}
                />
            )}
        </span>
    );
};

export default TemplateLogo;
