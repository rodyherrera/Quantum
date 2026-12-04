import { Navigate } from 'react-router-dom';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import CenterState from '@/shared/components/CenterState';
import EmptyState from '@/shared/components/EmptyState';
import ErrorState from '@/shared/components/ErrorState';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { githubRoutes } from '@quantum/contracts/modules/github/routes';
import { githubCopy as copy } from '@/modules/github/utils/error-messages';

const Authenticate = () => {
    const account = useQuery(githubRoutes.account);
    const restart = useMutation(githubRoutes.oauthStart, {
        onSuccess: ({ url }) => { window.location.href = url; }
    });

    if(account.loading && account.data === null){
        return (
            <>
                <PageBar title='GitHub' />
                <CenterState>
                    <EmptyState isBusy title='Connecting GitHub' description='Finishing the connection with your GitHub account.' />
                </CenterState>
            </>
        );
    }

    if(account.error !== undefined){
        return (
            <>
                <PageBar title='GitHub' />
                <PageBody variant='narrow'>
                    <ErrorState
                        title='Could not connect to GitHub'
                        description={copy(account.error) ?? ''}
                        onRetry={() => { void restart.run().catch(() => undefined); }}
                    />
                </PageBody>
            </>
        );
    }

    return <Navigate to='/applications' replace />;
};

export default Authenticate;
