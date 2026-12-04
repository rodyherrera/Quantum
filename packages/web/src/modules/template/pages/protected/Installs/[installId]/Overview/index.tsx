import { useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { cn } from '@heroui/react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import StatBand from '@/shared/components/StatBand';
import StatTile from '@/shared/components/StatTile';
import StatusText from '@/shared/components/StatusText';
import InlineError from '@/shared/components/InlineError';
import BoardSection from '@/shared/components/board/BoardSection';
import ListRow from '@/shared/components/list/ListRow';
import Segmented from '@/shared/components/layout/Segmented';
import EntitySelect from '@/shared/components/EntitySelect';
import { BoardSkeleton } from '@/shared/components/skeletons';
import UsageBoards from '@/modules/metric/components/UsageBoards';
import InstallBar from '@/modules/template/components/InstallBar';
import InstallActions from '@/modules/template/components/InstallActions';
import InstallProperties from '@/modules/template/components/InstallProperties';
import DeploymentProgress from '@/modules/template/components/DeploymentProgress';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import { TemplateInstallStatus } from '@quantum/contracts/modules/template/domain';
import { USAGE_POINTS, USAGE_WINDOWS, latestPoint, memoryHint, peakPoint, percent, perSecond } from '@/modules/metric/utils/usage';
import { installStatusColor, installStatusLabel, isInstallTransient } from '@/modules/template/utils/install-status';
import { installSourceLabel } from '@/modules/template/utils/install-source';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import { formatBytes } from '@/shared/utils/format-bytes';
import { formatClock } from '@/shared/utils/format-date';
import type { StackMetricSeries } from '@quantum/contracts/modules/metric/domain';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

interface UsageProps{
    install: TemplateInstall;
    series: StackMetricSeries;
}

/* The stat band: how the stack is, and what all its services used over the window, added up. */
const UsageBand = ({ install, series }: UsageProps) => {
    const latest = latestPoint(series);
    const peak = peakPoint(series);
    const published = install.services.filter((service) => service.ports.length > 0).length;

    return (
        <StatBand columns={5}>
            <StatTile
                label='Status'
                value={<StatusText color={installStatusColor(install.status)} label={installStatusLabel(install.status)} />}
                hint={`${plural(install.services.length, 'service')} · ${published} published`}
            />
            <StatTile
                label='CPU'
                value={latest === undefined ? '—' : percent(latest.cpuPercent)}
                hint={peak === undefined ? 'No samples in this window' : `Peak ${percent(peak.cpuPercent)} at ${formatClock(peak.ts)}`}
            />
            <StatTile label='Memory' value={latest === undefined ? '—' : formatBytes(latest.memUsage)} hint={memoryHint(latest)} />
            <StatTile label='Network in' value={formatBytes(series.received)} hint={latest === undefined ? 'Received in this window' : `${perSecond(latest.rxRate)} now`} />
            <StatTile label='Network out' value={formatBytes(series.sent)} hint={latest === undefined ? 'Sent in this window' : `${perSecond(latest.txRate)} now`} />
        </StatBand>
    );
};

const COLUMNS = 'grid-cols-[minmax(0,1fr)_4rem_5rem_2.5rem] sm:grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_5rem_5rem_2.5rem]';

const ALL = '';

interface ServiceUsageProps extends UsageProps{
    charted: string | null;
}

/* What each service uses on its own, busiest first. A row charts that service alone; again, the whole stack. */
const ServiceUsage = ({ install, series, charted }: ServiceUsageProps) => {
    const images = new Map(install.services.map((service) => [service.name, service.image]));
    const services = [...series.services].sort((a, b) => (b.cpuPercent ?? -1) - (a.cpuPercent ?? -1) || a.service.localeCompare(b.service));

    return (
        <BoardSection
            title='Services'
            meta={<Link to={`/installs/${install.id}/services`} className='transition-colors hover:text-foreground motion-reduce:transition-none'>Addresses and ports</Link>}
            flush
        >
            {services.length === 0 ? (
                <p className='border-t border-separator px-5 py-4 text-subtle'>No services yet. They appear here once the stack has been provisioned.</p>
            ) : (
                <div role='table' aria-label='Usage by service'>
                    <div role='row' className={`grid h-8 items-center gap-3 border-y border-separator px-5 text-xs font-medium text-subtle ${COLUMNS}`}>
                        <span role='columnheader'>Service</span>
                        <span role='columnheader' className='text-right'>CPU</span>
                        <span role='columnheader' className='text-right'>Memory</span>
                        <span role='columnheader' className='hidden text-right sm:block'>In</span>
                        <span role='columnheader' className='hidden text-right sm:block'>Out</span>
                        <span role='columnheader' className='sr-only'>Logs</span>
                    </div>

                    {services.map((usage) => {
                        const selected = usage.service === charted;
                        return (
                            <ListRow
                                key={usage.service}
                                className={cn('px-5', COLUMNS, selected && 'bg-default')}
                                to={selected ? '?' : `?service=${encodeURIComponent(usage.service)}`}
                                label={selected ? 'Chart the whole stack' : `Chart ${usage.service} on its own`}
                            >
                                <span role='cell' className='flex min-w-0 items-baseline gap-2'>
                                    <span className='truncate font-medium text-foreground'>{usage.service}</span>
                                    <code className='hidden min-w-0 truncate font-mono text-xs text-subtle md:inline' title={images.get(usage.service)}>{images.get(usage.service)}</code>
                                </span>
                                <span role='cell' className='text-right tabular-nums text-foreground'>{usage.cpuPercent === null ? '—' : percent(usage.cpuPercent)}</span>
                                <span role='cell' className='text-right tabular-nums text-foreground'>{usage.memUsage === null ? '—' : formatBytes(usage.memUsage)}</span>
                                <span role='cell' className='hidden text-right tabular-nums text-muted sm:block'>{formatBytes(usage.received)}</span>
                                <span role='cell' className='hidden text-right tabular-nums text-muted sm:block'>{formatBytes(usage.sent)}</span>
                                <span role='cell' className='text-right'>
                                    <Link
                                        to={`/installs/${install.id}/logs?service=${encodeURIComponent(usage.service)}`}
                                        className='text-xs text-subtle transition-colors hover:text-foreground motion-reduce:transition-none'
                                        aria-label={`Logs of ${usage.service}`}
                                    >
                                        Logs
                                    </Link>
                                </span>
                            </ListRow>
                        );
                    })}
                </div>
            )}
        </BoardSection>
    );
};

/*
 * A stack's dashboard, laid out like a repository's: the stat band under the bar, its services added
 * up into one CPU, memory and network beside its properties, then what each service uses on its
 * own. Picking a service, in the bar or its row, charts that service alone and keeps it in the
 * address. While the stack deploys, or after a deploy failed, the steps sit on top.
 */
const InstallOverview = () => {
    const install = useOutletContext<TemplateInstall>();
    const [minutes, setMinutes] = useState(60);
    const [params, setParams] = useSearchParams();
    // A service named in the address that the stack no longer has charts the whole stack.
    const requested = params.get('service');
    const charted = install.services.some((service) => service.name === requested) ? requested : null;
    const series = useQuery(
        metricRoutes.byInstall,
        { path: { id: install.id }, query: { minutes, points: USAGE_POINTS, ...(charted === null ? {} : { service: charted }) } },
        { pollMs: 20_000 }
    );
    const chart = (name: string) => setParams(name === ALL ? {} : { service: name }, { replace: true });

    const deploying = isInstallTransient(install.status);
    const failed = install.status === TemplateInstallStatus.Error;

    return (
        <>
            <InstallBar title='Overview' actions={<InstallActions install={install} />}>
                <Segmented label='Time window' options={USAGE_WINDOWS} value={minutes} onChange={setMinutes} />
                {install.services.length > 1 && (
                    <div className='w-44 shrink-0'>
                        <EntitySelect
                            items={[ALL, ...install.services.map((service) => service.name)]}
                            getKey={(name) => name}
                            getLabel={(name) => (name === ALL ? 'All services' : name)}
                            value={charted ?? ALL}
                            onChange={(key) => chart(String(key))}
                            ariaLabel='Service charted'
                        />
                    </div>
                )}
            </InstallBar>

            {(deploying || failed) && (
                <BoardSection title={deploying ? 'Deploying' : 'Last deploy failed'} meta={installSourceLabel(install)}>
                    <DeploymentProgress installId={install.id} active={deploying} />
                </BoardSection>
            )}

            {series.data === null ? (
                series.error !== undefined
                    ? <p className='px-5 py-4'><InlineError>{copy(series.error)}</InlineError></p>
                    : <BoardSkeleton stats={5} />
            ) : (
                <>
                    <UsageBand install={install} series={series.data} />
                    <UsageBoards
                        series={series.data}
                        scope={charted ?? undefined}
                        aside={<InstallProperties install={install} />}
                        empty={charted === null ? 'No samples in this window. They appear once the stack runs.' : `No samples of ${charted} in this window.`}
                    />
                    <ServiceUsage install={install} series={series.data} charted={charted} />
                </>
            )}
        </>
    );
};

export default InstallOverview;
