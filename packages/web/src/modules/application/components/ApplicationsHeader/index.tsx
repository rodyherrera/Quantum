import { Button, buttonVariants, cn, Dropdown } from '@heroui/react';
import { ChevronDown } from 'lucide-react';
import PageBar from '@/shared/components/layout/PageBar';
import ViewTabs from '@/shared/components/layout/ViewTabs';
import ApplicationsFilters from '@/modules/application/components/ApplicationsFilters';
import type { ApplicationsFiltersProps } from '@/modules/application/components/ApplicationsFilters';
import type { KindFilter } from '@/modules/application/utils/application-rows';

const VIEWS: { id: KindFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'repository', label: 'Repositories' },
    { id: 'stack', label: 'Stacks' },
    { id: 'database', label: 'Databases' },
    { id: 'template', label: 'Templates' }
];

interface ApplicationsHeaderProps{
    kind: KindFilter;
    counts: Record<KindFilter, number>;
    filters: ApplicationsFiltersProps;
    canAddDatabase: boolean;
    onKindChange: (kind: KindFilter) => void;
    onAddApplication: () => void;
    onAddCompose: () => void;
    onAddDatabase: () => void;
    onInstallTemplate: () => void;
}

/*
 * One bar: what kind of application on the left, whose and which by name on the right, beside the
 * button that adds one. Where the page is too narrow for all of it, the project and the search drop
 * to a row of their own under the bar.
 */
const ApplicationsHeader = ({
    kind,
    counts,
    filters,
    canAddDatabase,
    onKindChange,
    onAddApplication,
    onAddCompose,
    onAddDatabase,
    onInstallTemplate
}: ApplicationsHeaderProps) => (
    <>
        <PageBar
            title='Applications'
            actions={(
                <>
                    <ApplicationsFilters {...filters} className='mr-1.5 @max-[70rem]:hidden' />

                    <div className='flex'>
                        <Button size='sm' aria-label='New application' className='rounded-r-none!' onPress={onAddApplication}>
                            <span className='sm:hidden'>New</span>
                            <span className='hidden sm:inline'>New application</span>
                        </Button>

                        <Dropdown>
                            <Dropdown.Trigger
                                aria-label='More ways to deploy'
                                className={cn(buttonVariants({ size: 'sm', isIconOnly: true }), 'rounded-l-none! border-l border-accent-foreground/20')}
                            >
                                <ChevronDown aria-hidden='true' />
                            </Dropdown.Trigger>

                            <Dropdown.Popover placement='bottom end'>
                                <Dropdown.Menu aria-label='Deploy'>
                                    <Dropdown.Item key='compose' onAction={onAddCompose}>Deploy a stack</Dropdown.Item>
                                    <Dropdown.Item key='database' isDisabled={!canAddDatabase} onAction={onAddDatabase}>New database</Dropdown.Item>
                                    <Dropdown.Item key='template' onAction={onInstallTemplate}>Install a template</Dropdown.Item>
                                </Dropdown.Menu>
                            </Dropdown.Popover>
                        </Dropdown>
                    </div>
                </>
            )}
        >
            <ViewTabs
                label='Show'
                value={kind}
                onChange={onKindChange}
                items={VIEWS.map((view) => ({ ...view, count: counts[view.id] }))}
            />
        </PageBar>

        <ApplicationsFilters {...filters} className='shrink-0 border-b border-separator px-4 py-1.5 @min-[70rem]:hidden' />
    </>
);

export default ApplicationsHeader;
