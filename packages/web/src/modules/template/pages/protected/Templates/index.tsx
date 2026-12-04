import { useMemo, useState } from 'react';
import { SplitSkeleton } from '@/shared/components/skeletons';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import ListPageShell from '@/shared/components/ListPageShell';
import EmptyState from '@/shared/components/EmptyState';
import CenterState from '@/shared/components/CenterState';
import InstallTemplateDialog from '@/modules/template/components/InstallTemplateDialog';
import TemplateCatalogue from '@/modules/template/components/TemplateCatalogue';
import TemplateDetail from '@/modules/template/components/TemplateDetail';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { templateRoutes } from '@quantum/contracts/modules/template/routes';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import { matchesTemplate } from '@/modules/template/utils/template-search';
import type { Template } from '@quantum/contracts/modules/template/domain';

const Templates = () => {
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState<Template | null>(null);
    const [installTarget, setInstallTarget] = useState<Template | null>(null);

    const templates = useQuery(templateRoutes.list);

    const needle = search.trim().toLowerCase();
    const visible = useMemo(() => (templates.data ?? []).filter((template) => matchesTemplate(template, needle)), [templates.data, needle]);

    const shown = visible.find((template) => template.id === selected?.id) ?? visible[0] ?? null;
    const ready = templates.data !== null;

    return (
        <>
            <PageBar
                title='Templates'
                actions={ready ? (
                    <span className='text-xs tabular-nums text-subtle'>
                        {visible.length} {visible.length === 1 ? 'template' : 'templates'}
                    </span>
                ) : undefined}
            />

            <PageBody variant='flush' fill>
                {ready ? (
                    <div className='flex min-h-0 flex-1 flex-col lg:flex-row'>
                        <TemplateCatalogue
                            templates={visible}
                            search={search}
                            onSearchChange={setSearch}
                            selectedId={shown?.id ?? null}
                            onSelect={setSelected}
                        />

                        <div className='min-h-0 flex-1'>
                            {shown === null ? (
                                <CenterState className='h-full'>
                                    <EmptyState
                                        title='No templates available'
                                        description='Templates you can install into a project will appear here.'
                                    />
                                </CenterState>
                            ) : (
                                <TemplateDetail template={shown} onInstall={() => setInstallTarget(shown)} />
                            )}
                        </div>
                    </div>
                ) : (
                    <ListPageShell
                        loading={templates.error === undefined}
                        skeleton={<SplitSkeleton />}
                        error={templates.error}
                        errorTitle='Could not load templates'
                        getErrorDescription={copy}
                        onRetry={templates.reload}
                    />
                )}
            </PageBody>

            <InstallTemplateDialog
                key={installTarget?.id ?? 'install'}
                template={installTarget}
                onClose={() => setInstallTarget(null)}
            />
        </>
    );
};

export default Templates;
