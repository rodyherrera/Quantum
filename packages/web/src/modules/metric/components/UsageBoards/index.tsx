import BarChart from '@/shared/components/board/BarChart';
import BoardSection from '@/shared/components/board/BoardSection';
import BoardSplit from '@/shared/components/board/BoardSplit';
import { formatBytes } from '@/shared/utils/format-bytes';
import { formatClock } from '@/shared/utils/format-date';
import { latestPoint, percent, perSecond } from '@/modules/metric/utils/usage';
import type { ReactNode } from 'react';
import type { BarDatum } from '@/shared/components/board/BarChart';
import type { MetricPoint, MetricSeries } from '@quantum/contracts/modules/metric/domain';

const NoSamples = ({ children }: { children: ReactNode }) => (
    <p className='flex h-[90px] items-center text-subtle'>{children}</p>
);

interface UsageBoardsProps{
    series: MetricSeries;
    /* The app's properties, in a column beside the charts. */
    aside: ReactNode;
    /* What an empty window says, since an app and a stack start in their own words. */
    empty: string;
    /* The part of the app charted, when it is not the whole of it: one service of a stack. */
    scope?: string;
}

/* An app's CPU over its memory and the network, all on one window, with its properties beside them. */
const UsageBoards = ({ series, aside, empty, scope }: UsageBoardsProps) => {
    const { points } = series;
    const chart = (value: (point: MetricPoint) => number): BarDatum[] => points.map((point) => ({ label: formatClock(point.ts), value: value(point) }));
    const networkTop = Math.max(0, ...points.map((point) => Math.max(point.rxRate, point.txRate)));
    const memoryTop = Math.max(0, ...points.map((point) => point.memUsage)) * 1.25;
    const peak = Math.max(0, ...points.map((point) => point.cpuPercent));
    const latest = latestPoint(series);
    const none = points.length === 0;

    return (
        <div className='grid border-b border-separator lg:grid-cols-[minmax(0,1.8fr)_minmax(17.5rem,1fr)]'>
            <div className='min-w-0'>
                <BoardSection title='CPU' meta={none ? scope : [scope, `${points.length} slices`, `peak ${percent(peak)}`].filter(Boolean).join(' · ')}>
                    {none ? <NoSamples>{empty}</NoSamples> : <BarChart title='CPU' data={chart((point) => point.cpuPercent)} format={percent} height={170} />}
                </BoardSection>

                <BoardSplit layout='thirds' className='border-b-0'>
                    <BoardSection title='Memory' meta={latest === undefined ? undefined : `${formatBytes(latest.memUsage)} now`}>
                        {none ? <NoSamples>{empty}</NoSamples> : <BarChart title='Memory' data={chart((point) => point.memUsage)} format={formatBytes} height={90} max={memoryTop} dense />}
                    </BoardSection>

                    <BoardSection title='Network in' meta='Per second'>
                        {none ? <NoSamples>{empty}</NoSamples> : <BarChart title='Network in' data={chart((point) => point.rxRate)} format={perSecond} height={90} max={networkTop} dense />}
                    </BoardSection>

                    <BoardSection title='Network out' meta='Same scale as in'>
                        {none ? <NoSamples>{empty}</NoSamples> : <BarChart title='Network out' data={chart((point) => point.txRate)} format={perSecond} height={90} max={networkTop} dense />}
                    </BoardSection>
                </BoardSplit>
            </div>

            <section aria-label='Details' className='min-w-0 border-t border-separator px-5 pb-5 lg:border-l lg:border-t-0'>
                {aside}
            </section>
        </div>
    );
};

export default UsageBoards;
