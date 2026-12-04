import { useMemo } from 'react';
import { BoardSkeleton, PageSkeleton } from '@/shared/components/skeletons';
import { useRememberedSelection } from '@/shared/hooks/use-remembered-selection';
import PageBody from '@/shared/components/layout/PageBody';
import PageBar from '@/shared/components/layout/PageBar';
import ListPageShell from '@/shared/components/ListPageShell';
import EntitySelect from '@/shared/components/EntitySelect';
import MetricsOverview from '@/modules/metric/components/MetricsOverview';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import { containerLabel } from '@/modules/metric/utils/container-label';
import { metricCopy as copy } from '@/modules/metric/utils/error-messages';
import type { Metric } from '@quantum/contracts/modules/metric/domain';

const sortByTs = (samples: Metric[]): Metric[] =>
    [...samples].sort((a, b) => new Date(a.ts).valueOf() - new Date(b.ts).valueOf());

const Metrics = () => {
    const containers = useQuery(metricRoutes.containers);
    const containerIds = useMemo(() => (containers.data ?? []).map((entry) => entry.containerId), [containers.data]);
    const [containerId, setContainerId] = useRememberedSelection<number>('metrics.container', containerIds);

    // Samples land every few seconds and nothing announces them, so the open chart asks again on its own.
    const metrics = useQuery(metricRoutes.byContainer, containerId !== null && { path: { containerId }, query: { limit: 60 } }, { pollMs: 10_000 });

    const containersLoading = containers.loading && containers.data === null;
    if(containersLoading || (containers.error !== undefined && containers.data === null)){
        return (
            <ListPageShell
                bare
                loading={containersLoading}
                skeleton={<PageSkeleton actions={1}><BoardSkeleton stats={5} /></PageSkeleton>}
                error={containers.error}
                errorTitle='Could not load applications'
                getErrorDescription={copy}
                onRetry={containers.reload}
            />
        );
    }

    const items = containers.data ?? [];
    const samples = sortByTs(metrics.data ?? []);
    const latest = samples[samples.length - 1];

    return (
        <>
            <PageBar
                title='Metrics'
                actions={(
                    <div className='w-64 max-w-[50vw]'>
                        <EntitySelect
                            items={items}
                            getKey={(container) => container.containerId}
                            getLabel={containerLabel}
                            value={containerId}
                            onChange={(key) => setContainerId(Number(key))}
                            placeholder='Select an application'
                            ariaLabel='Application'
                        />
                    </div>
                )}
            />

            <PageBody variant='flush' fill>
                <ListPageShell
                    loading={metrics.loading && metrics.data === null}
                    skeleton={<BoardSkeleton stats={5} />}
                    error={metrics.error}
                    errorTitle='Could not load metrics'
                    getErrorDescription={copy}
                    onRetry={metrics.reload}
                    showPrompt={containerId === null}
                    prompt={{
                        title: 'Select an application',
                        description: 'Choose a repository, a database or a stack service to see its CPU, memory, network and processes.'
                    }}
                    isEmpty={latest === undefined}
                    empty={{
                        title: 'No samples yet',
                        description: 'This container has not reported any usage yet. Samples appear once it starts.'
                    }}
                >
                    {latest !== undefined && <MetricsOverview samples={samples} latest={latest} />}
                </ListPageShell>
            </PageBody>
        </>
    );
};

export default Metrics;
