import { Outlet, useParams } from 'react-router-dom';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import PageBar from '@/shared/components/layout/PageBar';
import CenterState from '@/shared/components/CenterState';
import ErrorState from '@/shared/components/ErrorState';
import { BoardSkeleton } from '@/shared/components/skeletons';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import { databaseCopy as copy } from '@/modules/database/utils/error-messages';

const LOADING_TRAIL = [{ label: 'Applications', to: '/applications' }];

/* A database's pages: the layout loads the database, hands it to the page on screen, and stands in while it loads or fails. */
const DatabaseLayout = () => {
    const { databaseId } = useParams<{ databaseId: string }>();
    // The resource stream refreshes it as its container changes, so it is not polled.
    const database = useQuery(databaseRoutes.get, { path: { id: Number(databaseId) } });

    if(database.loading && database.data === null){
        return (
            <>
                <PageBar title='Overview' trail={LOADING_TRAIL} />
                <BoardSkeleton stats={5} />
            </>
        );
    }

    if(database.data === null){
        return (
            <>
                <PageBar title='Database' trail={LOADING_TRAIL} />
                <CenterState>
                    <ErrorState title='Could not load the database' description={copy(database.error ?? new Error('Database::NotFound')) ?? ''} onRetry={database.reload} />
                </CenterState>
            </>
        );
    }

    return <Outlet context={database.data} />;
};

export default DatabaseLayout;
