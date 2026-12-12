import { useState } from 'react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useChannel } from '@pollium/readable-react/live/useChannel';
import { setData } from '@pollium/readable-react/query/data';
import { PageSkeleton } from '@/shared/components/skeletons';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import ViewSelect from '@/shared/components/layout/ViewSelect';
import ListPageShell from '@/shared/components/ListPageShell';
import EventsTable from '@/modules/activity/components/EventsTable';
import { activityRoutes } from '@quantum/contracts/modules/activity/routes';
import { activityGateway } from '@quantum/contracts/modules/activity/gateway';
import { activityCopy as copy } from '@/modules/activity/utils/error-messages';
import { ActivityLevel } from '@quantum/contracts/modules/activity/domain';
import type { ActivityEvent } from '@quantum/contracts/modules/activity/domain';

type LevelFilter = 'all' | ActivityLevel;

const VIEWS: { id: LevelFilter; label: string }[] = [
    { id: 'all', label: 'All events' },
    { id: ActivityLevel.Error, label: 'Errors' },
    { id: ActivityLevel.Warn, label: 'Warnings' },
    { id: ActivityLevel.Progress, label: 'In progress' },
    { id: ActivityLevel.Success, label: 'Succeeded' },
    { id: ActivityLevel.Info, label: 'Info' }
];

const countOf = (events: ActivityEvent[], level: LevelFilter): number =>
    level === 'all' ? events.length : events.filter((event) => event.level === level).length;

const Events = () => {
    // The stream keeps the list current while it is open, so it is read again only when the page opens.
    const history = useQuery(activityRoutes.list, {}, { fresh: true });
    const [level, setLevel] = useState<LevelFilter>('all');

    useChannel(activityGateway, {
        'activity.created': (event) => {
            setData(activityRoutes.list, {}, (page) => page && { ...page, items: [event, ...page.items] });
        }
    }, { join: ['subscribe', {}] });

    if(history.loading && history.data === null) return <PageSkeleton columns={4} />;

    const events = history.data?.items ?? [];

    const shown = level === 'all' ? events : events.filter((event) => event.level === level);

    return (
        <>
            <PageBar title='Events'>
                {history.error === undefined ? (
                    <ViewSelect
                        label='Level'
                        value={level}
                        onChange={setLevel}
                        items={VIEWS.map((view) => ({ ...view, count: countOf(events, view.id) }))}
                    />
                ) : undefined}
            </PageBar>

            <PageBody variant='flush' fill>
                <ListPageShell
                    error={history.error}
                    errorTitle='Could not load events'
                    getErrorDescription={copy}
                    onRetry={history.reload}
                    isEmpty={shown.length === 0}
                    empty={{
                        title: events.length === 0 ? 'No events yet' : 'No matches',
                        description: events.length === 0
                            ? 'Activity from your organization will show up here as it happens.'
                            : 'No events at this level. Show all events to see the rest.'
                    }}
                >
                    <EventsTable events={shown} />
                </ListPageShell>
            </PageBody>
        </>
    );
};

export default Events;
