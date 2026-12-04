import { useMemo, useState } from 'react';
import { cn } from '@heroui/react';
import { Button } from '@heroui/react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import Segmented from '@/shared/components/layout/Segmented';
import SearchInput from '@/shared/components/forms/SearchInput';
import ListPageShell from '@/shared/components/ListPageShell';
import EmptyState from '@/shared/components/EmptyState';
import { CardsSkeleton } from '@/shared/components/skeletons';
import TemplateCard from '@/modules/template/components/TemplateCard';
import InstallTemplateDialog from '@/modules/template/components/InstallTemplateDialog';
import { templateRoutes } from '@quantum/contracts/modules/template/routes';
import { groupTemplates, matchesGroup, sortGroups, tagCounts } from '@/modules/template/utils/catalogue-groups';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { CatalogueSort, TemplateGroup } from '@/modules/template/utils/catalogue-groups';

const PAGE = 60;
const CATEGORIES = 24;

const SORTS = [
    { value: 'popular' as const, label: 'Most starred' },
    { value: 'name' as const, label: 'Name' }
];

interface CategoriesProps{
    total: number;
    tags: [string, number][];
    value: string | null;
    onChange: (tag: string | null) => void;
}

const Categories = ({ total, tags, value, onChange }: CategoriesProps) => {
    const item = (tag: string | null, label: string, count: number) => (
        <button
            key={label}
            type='button'
            aria-pressed={value === tag}
            onClick={() => onChange(tag)}
            className={cn(
                'flex shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-md px-2 py-1.5 text-left transition-colors motion-reduce:transition-none',
                value === tag ? 'bg-default font-medium text-foreground' : 'text-muted hover:bg-default hover:text-foreground'
            )}
        >
            <span className='truncate'>{label}</span>
            <span className='font-normal tabular-nums text-subtle'>{count}</span>
        </button>
    );

    return (
        <nav aria-label='Categories' className='flex gap-px overflow-x-auto [scrollbar-width:none] lg:sticky lg:top-[calc(var(--bar-height)+1.25rem)] lg:w-52 lg:shrink-0 lg:flex-col lg:self-start'>
            {item(null, 'All categories', total)}
            {tags.map(([tag, count]) => item(tag, tag, count))}
        </nav>
    );
};

/*
 * The catalogue: an app per card, its variants inside, by category or by search. Most of it comes
 * from Dokploy's blueprints, described by awesome-selfhosted; both say so at the foot of the page.
 */
const Templates = () => {
    const [search, setSearch] = useState('');
    const [tag, setTag] = useState<string | null>(null);
    const [sort, setSort] = useState<CatalogueSort>('popular');
    const [shown, setShown] = useState(PAGE);
    const [open, setOpen] = useState<TemplateGroup | null>(null);

    const templates = useQuery(templateRoutes.list);
    const groups = useMemo(() => groupTemplates(templates.data ?? []), [templates.data]);
    const tags = useMemo(() => tagCounts(groups).slice(0, CATEGORIES), [groups]);

    const needle = search.trim().toLowerCase();
    const visible = useMemo(() => sortGroups(groups.filter((group) => matchesGroup(group, needle, tag)), sort), [groups, needle, tag, sort]);

    const narrow = (apply: () => void) => {
        apply();
        setShown(PAGE);
    };

    return (
        <>
            <PageBar
                title='Templates'
                center={<SearchInput label='Search templates' value={search} onChange={(value) => narrow(() => setSearch(value))} placeholder={`Search ${groups.length} apps`} className='w-full' />}
                actions={templates.data === null ? undefined : (
                    <>
                        <span className='hidden text-xs tabular-nums text-subtle xl:inline'>{visible.length} {visible.length === 1 ? 'app' : 'apps'}</span>
                        <Segmented label='Sort' options={SORTS} value={sort} onChange={setSort} />
                    </>
                )}
            />

            <PageBody>
                {templates.data === null ? (
                    <ListPageShell
                        loading={templates.error === undefined}
                        skeleton={<CardsSkeleton />}
                        error={templates.error}
                        errorTitle='Could not load templates'
                        getErrorDescription={copy}
                        onRetry={templates.reload}
                    />
                ) : (
                    <div className='flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-6'>
                        <Categories total={groups.length} tags={tags} value={tag} onChange={(next) => narrow(() => setTag(next))} />

                        <div className='flex min-w-0 flex-1 flex-col gap-4'>
                            {visible.length === 0 ? (
                                <EmptyState
                                    title={groups.length === 0 ? 'No templates yet' : 'No apps match'}
                                    description={groups.length === 0
                                        ? 'The catalogue fills in shortly after the server starts, and stays in sync once a day.'
                                        : 'Try another word, or another category.'}
                                />
                            ) : (
                                <div className='grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3'>
                                    {visible.slice(0, shown).map((group) => <TemplateCard key={group.key} group={group} onOpen={() => setOpen(group)} />)}
                                </div>
                            )}

                            {visible.length > shown && (
                                <div className='flex justify-center'>
                                    <Button variant='secondary' size='sm' onPress={() => setShown(shown + PAGE)}>Show more</Button>
                                </div>
                            )}

                            <p className='text-xs text-subtle'>
                                One-click templates from{' '}
                                <a href='https://github.com/Dokploy/templates' target='_blank' rel='noreferrer' className='underline underline-offset-2 hover:text-foreground'>Dokploy/templates</a>
                                {' '}(MIT). Descriptions, categories and stars from{' '}
                                <a href='https://github.com/awesome-selfhosted/awesome-selfhosted-data' target='_blank' rel='noreferrer' className='underline underline-offset-2 hover:text-foreground'>awesome-selfhosted-data</a>
                                {' '}(<a href='https://creativecommons.org/licenses/by-sa/3.0/' target='_blank' rel='noreferrer' className='underline underline-offset-2 hover:text-foreground'>CC BY-SA 3.0</a>).
                            </p>
                        </div>
                    </div>
                )}
            </PageBody>

            <InstallTemplateDialog
                key={open?.key ?? 'install'}
                template={open?.variants[0] ?? null}
                variants={open?.variants}
                onClose={() => setOpen(null)}
            />
        </>
    );
};

export default Templates;
