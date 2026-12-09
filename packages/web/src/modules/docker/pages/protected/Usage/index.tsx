import { useState } from 'react';
import { BoardSkeleton, PageSkeleton } from '@/shared/components/skeletons';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import Segmented from '@/shared/components/layout/Segmented';
import ListPageShell from '@/shared/components/ListPageShell';
import ListRow from '@/shared/components/list/ListRow';
import StatTile from '@/shared/components/StatTile';
import StatBand from '@/shared/components/StatBand';
import BoardSection from '@/shared/components/board/BoardSection';
import BoardSplit from '@/shared/components/board/BoardSplit';
import MeterList from '@/shared/components/board/MeterList';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { dockerRoutes } from '@quantum/contracts/modules/docker/routes';
import { serverRoutes } from '@quantum/contracts/modules/server/routes';
import { formatBytes } from '@/shared/utils/format-bytes';
import { rate, share } from '@/shared/utils/format-metrics';
import type { NetworkUsageStat, ResourceUsageStat, UsageApp } from '@quantum/contracts/modules/docker/domain';

const WINDOWS = [
    { value: 15, label: '15 min' },
    { value: 60, label: '1 hour' },
    { value: 360, label: '6 hours' },
    { value: 1440, label: '24 hours' }
];

interface AppUsage extends UsageApp{
    incoming: number;
    outgoing: number;
    avgCpu: number;
    avgMem: number;
    maxMem: number;
}

const keyOf = ({ kind, appId }: UsageApp): string => `${kind}-${appId}`;

/* Where an app's row leads: its Overview, or the list it lives in when it has none. */
const PAGE_OF: Record<UsageApp['kind'], (appId: number) => string> = {
    repository: (appId) => `/repositories/${appId}/overview`,
    install: (appId) => `/installs/${appId}/overview`,
    database: (appId) => `/databases/${appId}/overview`,
    codespace: () => '/codespaces'
};

const joinUsage = (network: NetworkUsageStat[], resources: ResourceUsageStat[]): AppUsage[] => {
    const byKey = new Map<string, AppUsage>();
    const entry = ({ kind, appId, name }: UsageApp): AppUsage => {
        const found = byKey.get(keyOf({ kind, appId, name })) ?? { kind, appId, name, incoming: 0, outgoing: 0, avgCpu: 0, avgMem: 0, maxMem: 0 };
        byKey.set(keyOf(found), found);
        return found;
    };

    for(const stat of network) Object.assign(entry(stat), { incoming: stat.incoming, outgoing: stat.outgoing });
    for(const stat of resources) Object.assign(entry(stat), { avgCpu: stat.avgCpu, avgMem: stat.avgMem, maxMem: stat.maxMem });

    return [...byKey.values()].sort((a, b) => (b.incoming + b.outgoing) - (a.incoming + a.outgoing));
};

const COLUMNS = 'grid-cols-[minmax(0,1fr)_4.75rem_4.75rem] sm:grid-cols-[minmax(0,1fr)_5rem_5rem_4.5rem_5.5rem]';

const AppsTable = ({ usage }: { usage: AppUsage[] }) => (
    <div role='table' aria-label='Usage by application'>
        <div role='row' className={`grid h-8 items-center gap-3 border-b border-separator px-5 text-xs font-medium text-subtle ${COLUMNS}`}>
            <span role='columnheader'>Application</span>
            <span role='columnheader' className='text-right'>In</span>
            <span role='columnheader' className='text-right'>Out</span>
            <span role='columnheader' className='hidden text-right sm:block'>Avg CPU</span>
            <span role='columnheader' className='hidden text-right sm:block'>Peak memory</span>
        </div>

        {usage.map((app) => (
            <ListRow key={keyOf(app)} className={`px-5 ${COLUMNS}`} to={PAGE_OF[app.kind](app.appId)} label={`Open ${app.name}`}>
                <span role='cell' className='flex min-w-0 items-center gap-2'>
                    <span className='truncate font-medium text-foreground'>{app.name}</span>
                </span>
                <span role='cell' className='text-right tabular-nums text-foreground'>{formatBytes(app.incoming)}</span>
                <span role='cell' className='text-right tabular-nums text-foreground'>{formatBytes(app.outgoing)}</span>
                <span role='cell' className='hidden text-right tabular-nums text-muted sm:block'>{rate(app.avgCpu)}%</span>
                <span role='cell' className='hidden text-right tabular-nums text-muted sm:block'>{formatBytes(app.maxMem)}</span>
            </ListRow>
        ))}
    </div>
);

const ServerHealth = () => {
    const health = useQuery(serverRoutes.health);
    const data = health.data;
    if(data === null) return null;

    return (
        <div className='mt-6'>
            <h3 className='mb-3 font-medium text-foreground'>Server</h3>
            <MeterList
                max={100}
                entries={[
                    { key: 'cpu', label: 'CPU', value: data.cpuPercent, display: `${rate(data.cpuPercent)}%` },
                    { key: 'memory', label: 'Memory', value: data.ramPercent, display: `${rate(data.ramPercent)}%` }
                ]}
            />
            <p className='mt-2.5 text-xs text-subtle'>{formatBytes(data.memTotal - data.memFree)} of {formatBytes(data.memTotal)} memory in use</p>
        </div>
    );
};

const Usage = () => {
    const [minutes, setMinutes] = useState(60);
    const network = useQuery(dockerRoutes.networkUsage, { query: { minutes } });
    const resources = useQuery(dockerRoutes.resourceUsage, { query: { minutes } });

    const retry = () => { network.reload(); resources.reload(); };
    const describe = () => 'Something went wrong loading usage data. Please try again.';

    const bar = (
        <PageBar
            title='Usage'
            actions={<Segmented label='Time window' options={WINDOWS} value={minutes} onChange={setMinutes} />}
        />
    );

    if((network.loading && network.data === null) || (resources.loading && resources.data === null)){
        return <PageSkeleton actions={1}><BoardSkeleton stats={4} /></PageSkeleton>;
    }

    const usage = joinUsage(network.data ?? [], resources.data ?? []);
    const incoming = usage.reduce((total, app) => total + app.incoming, 0);
    const outgoing = usage.reduce((total, app) => total + app.outgoing, 0);
    const across = `Across ${usage.length} ${usage.length === 1 ? 'application' : 'applications'}`;
    const transferred = incoming + outgoing;
    const peak = [...usage].sort((a, b) => b.maxMem - a.maxMem)[0];
    const busiest = [...usage].sort((a, b) => b.avgCpu - a.avgCpu)[0];

    return (
        <>
            {bar}

            <PageBody variant='flush' fill>
                <ListPageShell
                    error={network.error ?? resources.error}
                    errorTitle='Could not load usage'
                    getErrorDescription={describe}
                    onRetry={retry}
                    isEmpty={usage.length === 0}
                    empty={{
                        title: 'No usage yet',
                        description: 'Transfer, CPU and memory per application appear here once your applications have running containers.'
                    }}
                >
                    <StatBand columns={4}>
                        <StatTile label='Transferred in' value={formatBytes(incoming)} hint={across} />
                        <StatTile label='Transferred out' value={formatBytes(outgoing)} hint={across} />
                        <StatTile label='Peak memory' value={formatBytes(peak?.maxMem ?? 0)} hint={peak === undefined ? 'No memory samples' : `Highest of any application · ${peak.name}`} />
                        <StatTile
                            label='Busiest application'
                            value={busiest === undefined ? '—' : busiest.name}
                            hint={busiest === undefined ? 'No CPU samples' : `${rate(busiest.avgCpu)}% average CPU`}
                        />
                    </StatBand>

                    <BoardSplit layout='main'>
                        <BoardSection title='Applications' meta={`${usage.length} ${usage.length === 1 ? 'application' : 'applications'}`} flush>
                            <AppsTable usage={usage} />
                        </BoardSection>

                        <BoardSection title='Share of transfer' meta='In and out'>
                            <MeterList
                                entries={usage.map((app) => ({
                                    key: keyOf(app),
                                    label: app.name,
                                    value: app.incoming + app.outgoing,
                                    display: share(app.incoming + app.outgoing, transferred)
                                }))}
                            />
                            <ServerHealth />
                        </BoardSection>
                    </BoardSplit>
                </ListPageShell>
            </PageBody>
        </>
    );
};

export default Usage;
