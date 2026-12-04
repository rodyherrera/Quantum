import PageBody from '@/shared/components/layout/PageBody';
import RepositoryBar from '@/modules/repository/components/RepositoryBar';
import { useParams } from 'react-router-dom';
import { FieldsSkeleton } from '@/shared/components/skeletons';
import ErrorState from '@/shared/components/ErrorState';
import EmptyState from '@/shared/components/EmptyState';
import CenterState from '@/shared/components/CenterState';
import EnvironmentVariablesEditor from '@/shared/components/EnvironmentVariablesEditor';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { deploymentRoutes } from '@quantum/contracts/modules/deployment/routes';
import { isNotFound } from '@/shared/utils/errors';
import { deploymentCopy as copy } from '@/modules/repository/utils/error-messages';

const NoDeploymentYet = () => (
    <CenterState>
        <EmptyState
            title='No deployment yet'
            description='Environment variables become available after your first deploy.'
        />
    </CenterState>
);

const EnvironmentVariables = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const environment = useQuery(deploymentRoutes.environment, { path: { repositoryId: Number(repositoryId) } });
    const update = useMutation(deploymentRoutes.update, { invalidates: [deploymentRoutes.environment] });

    if(environment.loading && environment.data === null){
        return <FieldsSkeleton rows={4} />;
    }

    if(environment.error !== undefined && environment.data === null){
        if(isNotFound(environment.error)) return <NoDeploymentYet />;

        return (
            <CenterState>
                <ErrorState
                    title='Could not load environment variables'
                    description={copy(environment.error) ?? ''}
                    onRetry={environment.reload}
                />
            </CenterState>
        );
    }

    const data = environment.data;
    if(data === null) return <NoDeploymentYet />;

    return (
        <EnvironmentVariablesEditor
            key={data.deploymentId}
            variables={data.environmentVariables}
            save={(environmentVariables) => update.run({ path: { id: data.deploymentId }, body: { environmentVariables } })}
            getErrorMessage={copy}
            description='Available to your app at build and run time, and carried over to every new deployment. A .env at the repository root fills in any variable not set here. Saved automatically; redeploy to apply.'
            emptyDescription='Add a variable to make it available to your app at build and run time.'
        />
    );
};

/* Each repository page draws its own bar, since the sections moved to the sidebar. */
const EnvironmentVariablesPage = () => (
    <>
        <RepositoryBar title='Environment' />
        <PageBody fill>
            <EnvironmentVariables />
        </PageBody>
    </>
);

export default EnvironmentVariablesPage;
