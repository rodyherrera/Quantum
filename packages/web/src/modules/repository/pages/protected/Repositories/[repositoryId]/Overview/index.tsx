import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@heroui/react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import StatBand from '@/shared/components/StatBand';
import StatTile from '@/shared/components/StatTile';
import StatusText from '@/shared/components/StatusText';
import InlineError from '@/shared/components/InlineError';
import BarChart from '@/shared/components/board/BarChart';
import BoardSection from '@/shared/components/board/BoardSection';
import BoardSplit from '@/shared/components/board/BoardSplit';
import ListRow from '@/shared/components/list/ListRow';
import Segmented from '@/shared/components/layout/Segmented';
import { BoardSkeleton } from '@/shared/components/skeletons';
import WorkspaceButton from '@/modules/codespace/components/WorkspaceButton';
import RepositoryBar from '@/modules/repository/components/RepositoryBar';
import RepositoryProperties from '@/modules/repository/components/RepositoryProperties';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { deploymentRoutes } from '@quantum/contracts/modules/deployment/routes';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import { RepositoryOperation } from '@quantum/contracts/modules/repository/domain';
import { containerStatusColor, containerStatusLabel, isContainerRunning, isContainerTransient } from '@/modules/application/utils/container-status';
import { deploymentStatusColor, deploymentStatusLabel } from '@/modules/repository/utils/deployment-status';
import { repositoryDetailCopy as copy } from '@/modules/repository/utils/error-messages';
import { formatBytes } from '@/shared/utils/format-bytes';
import { formatAgo, formatClock, formatDate } from '@/shared/utils/format-date';
import { rate } from '@/shared/utils/format-metrics';
import type { BarDatum } from '@/shared/components/board/BarChart';
import type { Deployment } from '@quantum/contracts/modules/deployment/domain';
import type { MetricPoint, MetricSeries } from '@quantum/contracts/modules/metric/domain';
import type { Repository } from '@quantum/contracts/modules/repository/domain';

const WINDOWS = [
    { value: 15, label: '15 min' },
    { value: 60, label: '1 hour' },
    { value: 360, label: '6 hours' },
    { value: 1440, label: '24 hours' }
];
const POINTS = 60;
const RECENT_DEPLOYMENTS = 5;

const percent = (value: number): string => `${rate(value)}%`;
const perSecond = (bytes: number): string => `${formatBytes(bytes)}/s`;

interface UsageProps{
    repository: Repository;
    series: MetricSeries;
    deployments: Deployment[];
}

/* The stat band: how the app is, and what it used over the window. */
const UsageBand = ({ repository, series, deployments }: UsageProps) => {
    const sampled = series.points.filter((point) => point.samples > 0);
    const latest = sampled.at(-1);
    const peak = sampled.reduce<MetricPoint | undefined>((top, point) => (top === undefined || point.cpuPercent > top.cpuPercent ? point : top), undefined);
    const live = deployments[0];

    return (
        <StatBand columns={5}>
            <StatTile
                label='Status'
                value={<StatusText color={containerStatusColor(repository.containerStatus)} label={containerStatusLabel(repository.containerStatus)} />}
                hint={live === undefined ? 'Not deployed yet' : `Deployed ${formatAgo(live.createdAt)}`}
            />
            <StatTile
                label='CPU'
                value={latest === undefined ? '—' : percent(latest.cpuPercent)}
                hint={peak === undefined ? 'No samples in this window' : `Peak ${percent(peak.cpuPercent)} at ${formatClock(peak.ts)}`}
            />
            <StatTile
                label='Memory'
                value={latest === undefined ? '—' : formatBytes(latest.memUsage)}
                hint={latest === undefined || latest.memLimit === 0 ? 'No samples in this window' : `${percent((latest.memUsage / latest.memLimit) * 100)} of ${formatBytes(latest.memLimit)}`}
            />
            <StatTile label='Network in' value={formatBytes(series.received)} hint={latest === undefined ? 'Received in this window' : `${perSecond(latest.rxRate)} now`} />
            <StatTile label='Network out' value={formatBytes(series.sent)} hint={latest === undefined ? 'Sent in this window' : `${perSecond(latest.txRate)} now`} />
        </StatBand>
    );
};

const NoSamples = () => (
    <p className='flex h-[90px] items-center text-subtle'>No samples in this window. They appear once the app runs.</p>
);

/* CPU over memory and the network, with the app's properties beside them all. */
const UsageBoards = ({ repository, series }: Pick<UsageProps, 'repository' | 'series'>) => {
    const { points } = series;
    const chart = (value: (point: MetricPoint) => number): BarDatum[] => points.map((point) => ({ label: formatClock(point.ts), value: value(point) }));
    const networkTop = Math.max(0, ...points.map((point) => Math.max(point.rxRate, point.txRate)));
    const memoryTop = Math.max(0, ...points.map((point) => point.memUsage)) * 1.25;
    const peak = Math.max(0, ...points.map((point) => point.cpuPercent));
    const latest = points.filter((point) => point.samples > 0).at(-1);

    return (
        <div className='grid border-b border-separator lg:grid-cols-[minmax(0,1.8fr)_minmax(17.5rem,1fr)]'>
            <div className='min-w-0'>
                <BoardSection title='CPU' meta={points.length === 0 ? undefined : `${points.length} slices · peak ${percent(peak)}`}>
                    {points.length === 0 ? <NoSamples /> : <BarChart title='CPU' data={chart((point) => point.cpuPercent)} format={percent} height={170} />}
                </BoardSection>

                <BoardSplit layout='thirds' className='border-b-0'>
                <BoardSection title='Memory' meta={latest === undefined ? undefined : `${formatBytes(latest.memUsage)} now`}>
                    {points.length === 0 ? <NoSamples /> : <BarChart title='Memory' data={chart((point) => point.memUsage)} format={formatBytes} height={90} max={memoryTop} dense />}
                </BoardSection>

                <BoardSection title='Network in' meta='Per second'>
                    {points.length === 0 ? <NoSamples /> : <BarChart title='Network in' data={chart((point) => point.rxRate)} format={perSecond} height={90} max={networkTop} dense />}
                </BoardSection>

                <BoardSection title='Network out' meta='Same scale as in'>
                    {points.length === 0 ? <NoSamples /> : <BarChart title='Network out' data={chart((point) => point.txRate)} format={perSecond} height={90} max={networkTop} dense />}
                </BoardSection>
                </BoardSplit>
            </div>

            <section aria-label='Details' className='min-w-0 border-t border-separator px-5 pb-5 lg:border-l lg:border-t-0'>
                <RepositoryProperties repository={repository} />
            </section>
        </div>
    );
};

const RecentDeployments = ({ repositoryId, deployments }: { repositoryId: number; deployments: Deployment[] }) => (
    <BoardSection
        title='Deployments'
        meta={<Link to={`/repositories/${repositoryId}/deployments`} className='transition-colors hover:text-foreground motion-reduce:transition-none'>View all</Link>}
        flush
    >
        {deployments.length === 0 ? (
            <p className='border-t border-separator px-5 py-4 text-subtle'>No deployments yet. Start the app to create its first one.</p>
        ) : deployments.slice(0, RECENT_DEPLOYMENTS).map((deployment) => (
            <ListRow
                key={deployment.id}
                className='grid-cols-[6.5rem_minmax(0,1fr)_auto] px-5 first:border-t'
                to={`/repositories/${repositoryId}/deployments`}
                label={`Deployment #${deployment.id}`}
            >
                <StatusText color={deploymentStatusColor(deployment.status)} label={deploymentStatusLabel(deployment.status)} className='text-xs font-medium' />
                <span className='min-w-0 truncate'>
                    <span className='font-medium text-foreground'>{deployment.commit?.message.split('\n')[0] ?? `Deployment #${deployment.id}`}</span>
                    {deployment.artifact !== null && <span className='ml-2 font-mono text-xs text-subtle'>{deployment.artifact.tag}</span>}
                </span>
                <time dateTime={deployment.createdAt} title={formatDate(deployment.createdAt)} className='text-xs tabular-nums text-subtle'>{formatAgo(deployment.createdAt)}</time>
            </ListRow>
        ))}
    </BoardSection>
);

interface ActionsProps{
    repository: Repository;
}

/* Open the code, restart, or start and stop; an operation opens Deployments, where its pipeline plays. */
const OverviewActions = ({ repository }: ActionsProps) => {
    const navigate = useNavigate();
    const operate = useMutation(deploymentRoutes.operate, { path: { repositoryId: repository.id } });
    const running = isContainerRunning(repository.containerStatus);
    const busy = operate.loading || isContainerTransient(repository.containerStatus);

    const run = async (operation: RepositoryOperation) => {
        const accepted = await operate.run({ body: { operation } }).then((result) => result, () => null);
        if(accepted !== null) navigate(`/repositories/${repository.id}/deployments?job=${accepted.jobId}`);
    };

    return (
        <>
            {operate.error !== undefined && <InlineError className='hidden max-w-64 truncate lg:inline'>{copy(operate.error)}</InlineError>}
            {/* On a phone the bar keeps the one action that changes the app's state; the rest wait for a wider screen. */}
            <span className='contents max-sm:hidden'>
                <WorkspaceButton target={{ kind: 'repository', id: repository.id }} compact />
                <Button size='sm' variant='secondary' isDisabled={busy} onPress={() => { void run(RepositoryOperation.Restart); }}>Restart</Button>
            </span>
            <Button size='sm' isDisabled={busy} onPress={() => { void run(running ? RepositoryOperation.Stop : RepositoryOperation.Start); }}>
                {running ? 'Stop' : 'Start'}
            </Button>
        </>
    );
};

/*
 * A repository's dashboard, laid out like Usage: the stat band under the bar, then its CPU beside
 * its properties, memory and the network side by side, and its latest deployments. The usage comes
 * already cut into slices of the chosen window and is asked for again every 20 seconds.
 */
const Overview = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const id = Number(repositoryId);
    const [minutes, setMinutes] = useState(60);

    const repository = useQuery(repositoryRoutes.get, { path: { id } });
    const deployments = useQuery(deploymentRoutes.listByRepository, { path: { repositoryId: id } });
    const series = useQuery(metricRoutes.byRepository, { path: { id }, query: { minutes, points: POINTS } }, { pollMs: 20_000 });

    const loaded = repository.data !== null && series.data !== null;

    return (
        <>
            <RepositoryBar title='Overview' actions={repository.data === null ? undefined : <OverviewActions repository={repository.data} />}>
                <Segmented label='Time window' options={WINDOWS} value={minutes} onChange={setMinutes} />
            </RepositoryBar>

            {!loaded ? (
                series.error !== undefined && series.data === null
                    ? <p className='px-5 py-4'><InlineError>{copy(series.error)}</InlineError></p>
                    : <BoardSkeleton stats={5} />
            ) : (
                <>
                    <UsageBand repository={repository.data!} series={series.data!} deployments={deployments.data ?? []} />
                    <UsageBoards repository={repository.data!} series={series.data!} />
                    <RecentDeployments repositoryId={id} deployments={deployments.data ?? []} />
                </>
            )}
        </>
    );
};

export default Overview;
