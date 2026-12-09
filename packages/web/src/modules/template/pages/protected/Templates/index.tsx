import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cn } from '@heroui/react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import Segmented from '@/shared/components/layout/Segmented';
import SearchInput from '@/shared/components/forms/SearchInput';
import ListPageShell from '@/shared/components/ListPageShell';
import EmptyState from '@/shared/components/EmptyState';
import { TableSkeleton } from '@/shared/components/skeletons';
import TemplateRow from '@/modules/template/components/TemplateRow';
import TemplatePanel from '@/modules/template/components/TemplatePanel';
import { templateInstallRoutes, templateRoutes } from '@quantum/contracts/modules/template/routes';
import { groupTemplates, matchesGroup, shelfCounts, sortGroups } from '@/modules/template/utils/catalogue-groups';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';
import type { CatalogueSort, TemplateGroup } from '@/modules/template/utils/catalogue-groups';

const SORTS = [
    { value: 'popular' as const, label: 'Most starred' },
    { value: 'name' as const, label: 'Name' }
];

/* Not a shelf: the apps the organization already runs. */
const INSTALLED = 'Installed';

const NONE: TemplateInstall[] = [];

interface ShelvesProps{
    total: number;
    installed: number;
    shelves: [string, number][];
    value: string | null;
    onChange: (shelf: string | null) => void;
    className?: string;
}

const Shelves = ({ total, installed, shelves, value, onChange, className }: ShelvesProps) => {
    const item = (shelf: string | null, label: string, count: number) => (
        <button
            key={label}
            type='button'
            aria-pressed={value === shelf}
            onClick={() => onChange(shelf)}
            className={cn(
                'flex shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-md px-2 py-1.5 text-left transition-colors motion-reduce:transition-none',
                value === shelf ? 'bg-default font-medium text-foreground' : 'text-muted hover:bg-default hover:text-foreground'
            )}
        >
            {label}
            <span className='font-normal tabular-nums text-subtle'>{count}</span>
        </button>
    );

    return (
        <nav
            aria-label='Categories'
            className={cn(
                'flex shrink-0 gap-px overflow-x-auto border-b border-separator px-3 py-2 [scrollbar-width:none]',
                'lg:w-52 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-4',
                className
            )}
        >
            {item(null, 'All', total)}
            {installed > 0 && item(INSTALLED, INSTALLED, installed)}
            <span aria-hidden='true' className='mx-2 my-2 hidden border-t border-separator lg:block' />
            {shelves.map(([shelf, count]) => item(shelf, shelf, count))}
        </nav>
    );
};

/*
 * The catalogue: an app per row, by shelf or by search, and the one picked beside the list to install.
 * The pick lives in `?app=`, so a link opens it. Most of it comes from Dokploy's blueprints, described
 * by awesome-selfhosted; both say so at the foot of the list.
 */
const Templates = () => {
    const [params, setParams] = useSearchParams();
    const [search, setSearch] = useState('');
    const [shelf, setShelf] = useState<string | null>(null);
    const [sort, setSort] = useState<CatalogueSort>('popular');

    const templates = useQuery(templateRoutes.list);
    const installs = useQuery(templateInstallRoutes.list);
    const groups = useMemo(() => groupTemplates(templates.data ?? []), [templates.data]);
    const shelves = useMemo(() => shelfCounts(groups), [groups]);

    const installsOf = useMemo(() => {
        const byTemplate = new Map<number, TemplateInstall[]>();
        for(const entry of installs.data ?? []){
            if(entry.templateId !== null) byTemplate.set(entry.templateId, [...(byTemplate.get(entry.templateId) ?? []), entry]);
        }
        return new Map(groups.map((group) => [group.key, group.variants.flatMap((variant) => byTemplate.get(variant.id) ?? [])]));
    }, [groups, installs.data]);
    const isInstalled = (group: TemplateGroup) => (installsOf.get(group.key)?.length ?? 0) > 0;
    const installedCount = groups.filter(isInstalled).length;

    const needle = search.trim().toLowerCase();
    const visible = sortGroups(
        groups.filter((group) => shelf === INSTALLED ? isInstalled(group) && matchesGroup(group, needle, null) : matchesGroup(group, needle, shelf)),
        sort
    );

    const open = groups.find((group) => group.key === params.get('app')) ?? null;

    const select = (key: string | null) => {
        setParams((current) => {
            const next = new URLSearchParams(current);
            if(key === null) next.delete('app');
            else next.set('app', key);
            return next;
        }, { replace: true });
    };

    return (
        <>
            <PageBar
                title='Templates'
                center={<SearchInput label='Search templates' value={search} onChange={setSearch} placeholder={`Search ${groups.length} apps`} className='w-full' />}
                actions={templates.data === null ? undefined : <Segmented label='Sort' options={SORTS} value={sort} onChange={setSort} />}
            />

            <PageBody variant='flush' fill>
                {templates.data === null ? (
                    <ListPageShell
                        loading={templates.error === undefined}
                        skeleton={<TableSkeleton rows={12} columns={4} />}
                        error={templates.error}
                        errorTitle='Could not load templates'
                        getErrorDescription={copy}
                        onRetry={templates.reload}
                    />
                ) : (
                    <div className='relative flex min-h-0 flex-1 flex-col lg:flex-row'>
                        <Shelves
                            total={groups.length}
                            installed={installedCount}
                            shelves={shelves}
                            value={shelf}
                            onChange={setShelf}
                            className={cn(open !== null && 'lg:hidden')}
                        />

                        <div className='@container/list flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto'>
                            {visible.length === 0 ? (
                                <EmptyState
                                    title={groups.length === 0 ? 'No templates yet' : 'No matches'}
                                    description={groups.length === 0 ? 'The catalogue syncs shortly after the server starts.' : undefined}
                                />
                            ) : visible.map((group) => (
                                <TemplateRow
                                    key={group.key}
                                    group={group}
                                    installed={isInstalled(group)}
                                    selected={group.key === open?.key}
                                    onOpen={() => select(group.key)}
                                />
                            ))}

                            <p className='mt-auto px-4 py-4 text-xs text-subtle'>
                                From{' '}
                                <a href='https://github.com/Dokploy/templates' target='_blank' rel='noreferrer' className='underline underline-offset-2 hover:text-foreground'>Dokploy/templates</a>
                                {' '}(MIT) and{' '}
                                <a href='https://github.com/awesome-selfhosted/awesome-selfhosted-data' target='_blank' rel='noreferrer' className='underline underline-offset-2 hover:text-foreground'>awesome-selfhosted-data</a>
                                {' '}(<a href='https://creativecommons.org/licenses/by-sa/3.0/' target='_blank' rel='noreferrer' className='underline underline-offset-2 hover:text-foreground'>CC BY-SA 3.0</a>).
                            </p>
                        </div>

                        {open !== null && (
                            <TemplatePanel
                                key={open.key}
                                group={open}
                                installs={installsOf.get(open.key) ?? NONE}
                                onClose={() => select(null)}
                                className='max-lg:absolute max-lg:inset-0 max-lg:z-10'
                            />
                        )}
                    </div>
                )}
            </PageBody>
        </>
    );
};

export default Templates;
