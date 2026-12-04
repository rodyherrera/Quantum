import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@heroui/react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import StatBand from '@/shared/components/StatBand';
import StatTile from '@/shared/components/StatTile';
import StatusText from '@/shared/components/StatusText';
import InlineError from '@/shared/components/InlineError';
import Segmented from '@/shared/components/layout/Segmented';
import { BoardSkeleton } from '@/shared/components/skeletons';
import UsageBoards from '@/modules/metric/components/UsageBoards';
import DatabaseBar from '@/modules/database/components/DatabaseBar';
import DatabaseBackups from '@/modules/database/components/DatabaseBackups';
import DatabaseProperties from '@/modules/database/components/DatabaseProperties';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import { USAGE_POINTS, USAGE_WINDOWS, latestPoint, memoryHint, peakPoint, percent, perSecond } from '@/modules/metric/utils/usage';
import { databaseStatusColor, databaseStatusLabel, isDatabaseTransient } from '@/modules/application/utils/status';
import { ENGINE_LABEL } from '@/modules/database/utils/engine';
import { databaseCopy as copy } from '@/modules/database/utils/error-messages';
import { formatBytes } from '@/shared/utils/format-bytes';
import { formatClock } from '@/shared/utils/format-date';
import type { Database } from '@quantum/contracts/modules/database/domain';
import type { MetricSeries } from '@quantum/contracts/modules/metric/domain';

/* The stat band: how the database is, and what it used over the window. */
const UsageBand = ({ database, series }: { database: Database; series: MetricSeries }) => {
    const latest = latestPoint(series);
    const peak = peakPoint(series);

    return (
        <StatBand columns={5}>
            <StatTile
                label='Status'
                value={<StatusText color={databaseStatusColor(database.status)} label={databaseStatusLabel(database.status)} />}
                hint={`${ENGINE_LABEL[database.engine]} ${database.version ?? ''}`.trim()}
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

/* A backup runs in the background; the database shows Backing up until it lands in the list. */
const BackupButton = ({ database }: { database: Database }) => {
    const backup = useMutation(databaseRoutes.backup, { path: { id: database.id }, invalidates: [databaseRoutes.listByProject, databaseRoutes.get] });

    return (
        <>
            {backup.error !== undefined && <InlineError className='hidden max-w-64 truncate lg:inline'>{copy(backup.error)}</InlineError>}
            <Button size='sm' isDisabled={isDatabaseTransient(database.status)} isPending={backup.loading} onPress={() => { void backup.run().catch(() => undefined); }}>
                Back up now
            </Button>
        </>
    );
};

/*
 * A database's dashboard, laid out like a repository's: the stat band under the bar, its CPU,
 * memory and network beside its properties and connection string, then its backups.
 */
const DatabaseOverview = () => {
    const database = useOutletContext<Database>();
    const [minutes, setMinutes] = useState(60);
    const series = useQuery(metricRoutes.byDatabase, { path: { id: database.id }, query: { minutes, points: USAGE_POINTS } }, { pollMs: 20_000 });

    return (
        <>
            <DatabaseBar title='Overview' actions={<BackupButton database={database} />}>
                <Segmented label='Time window' options={USAGE_WINDOWS} value={minutes} onChange={setMinutes} />
            </DatabaseBar>

            {series.data === null ? (
                series.error !== undefined
                    ? <p className='px-5 py-4'><InlineError>{copy(series.error)}</InlineError></p>
                    : <BoardSkeleton stats={5} />
            ) : (
                <>
                    <UsageBand database={database} series={series.data} />
                    <UsageBoards series={series.data} aside={<DatabaseProperties database={database} />} empty='No samples in this window. They appear once the database runs.' />
                    <DatabaseBackups database={database} />
                </>
            )}
        </>
    );
};

export default DatabaseOverview;
