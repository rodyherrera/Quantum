import { Outlet, useParams } from 'react-router-dom';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import PageBar from '@/shared/components/layout/PageBar';
import CenterState from '@/shared/components/CenterState';
import ErrorState from '@/shared/components/ErrorState';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { repositoryDetailCopy as copy } from '@/modules/repository/utils/error-messages';

/*
 * A repository's pages. Its sections live in the sidebar and each page draws its own bar, so the
 * layout only loads the repository, which every section reads, and stands in when that fails.
 */
const RepositoryLayout = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const repository = useQuery(repositoryRoutes.get, { path: { id: Number(repositoryId) } });

    if(repository.error !== undefined && repository.data === null){
        return (
            <>
                <PageBar title='Repository' trail={[{ label: 'Applications', to: '/applications' }]} />
                <CenterState>
                    <ErrorState
                        title='Could not load repository'
                        description={copy(repository.error) ?? ''}
                        onRetry={repository.reload}
                    />
                </CenterState>
            </>
        );
    }

    return <Outlet />;
};

export default RepositoryLayout;
