import { Outlet, useParams } from 'react-router-dom';
import { DetailHeaderSkeleton, DetailRailSkeleton } from '@/shared/components/skeletons';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import DetailView from '@/shared/components/detail/DetailView';
import DetailHeader from '@/shared/components/detail/DetailHeader';
import TabNav from '@/shared/components/detail/TabNav';
import CenterState from '@/shared/components/CenterState';
import ErrorState from '@/shared/components/ErrorState';
import StatusText from '@/shared/components/StatusText';
import InlineEdit from '@/shared/components/InlineEdit';
import InlineError from '@/shared/components/InlineError';
import WorkspaceButton from '@/modules/codespace/components/WorkspaceButton';
import PortLinks from '@/modules/repository/components/PortLinks';
import RepositoryProperties from '@/modules/repository/components/RepositoryProperties';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import {
    containerStatusColor,
    containerStatusLabel
} from '@/modules/application/utils/container-status';
import { displayName, sourcePath } from '@/modules/repository/utils/repository-display';
import { repositoryDetailCopy as copy } from '@/modules/repository/utils/error-messages';
import type { Crumb } from '@/shared/components/layout/PageBar';
import type { TabNavItem } from '@/shared/components/detail/TabNav';
import type { Repository } from '@quantum/contracts/modules/repository/domain';

const TRAIL: Crumb[] = [{ label: 'Applications', to: '/applications' }];

const TABS: TabNavItem[] = [
    { label: 'Deployments', to: 'deployments' },
    { label: 'Environment', to: 'environment-variables' },
    { label: 'Logs', to: 'logs' },
    { label: 'Shell', to: 'shell' },
    { label: 'Settings', to: 'settings' }
];

interface RepositoryHeaderProps{
    repository: Repository;
    renameError: Error | undefined;
    onRename: (name: string) => Promise<unknown>;
}

const RepositoryHeader = ({ repository, renameError, onRename }: RepositoryHeaderProps) => (
    <DetailHeader
        title={(
            <InlineEdit
                value={displayName(repository)}
                ariaLabel='Repository name'
                onCommit={onRename}
                className='-mx-1 rounded-md px-1 transition-colors hover:bg-default focus-visible:bg-default motion-reduce:transition-none'
            />
        )}
        error={renameError === undefined ? undefined : <InlineError>{copy(renameError)}</InlineError>}
        meta={(
            <>
                <StatusText color={containerStatusColor(repository.containerStatus)} label={containerStatusLabel(repository.containerStatus)} />

                {repository.framework !== null && <span>{repository.framework}</span>}

                <span className='truncate font-mono text-xs'>{repository.branch}</span>

                <a
                    href={repository.url}
                    target='_blank'
                    rel='noreferrer'
                    title={repository.url}
                    className='truncate underline-offset-2 transition-colors hover:text-foreground hover:underline motion-reduce:transition-none'
                >
                    {sourcePath(repository.url)}
                </a>

                {repository.ports.length > 0 && <PortLinks ports={repository.ports} />}
            </>
        )}
        actions={<WorkspaceButton target={{ kind: 'repository', id: repository.id }} />}
    />
);

const RepositoryLayout = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const id = Number(repositoryId);

    // Every tab reads this same repository, so the tab below loads beside it instead of after it.
    const repository = useQuery(repositoryRoutes.get, { path: { id } });
    const rename = useMutation(repositoryRoutes.update, { path: { id }, invalidates: [repositoryRoutes.mine] });

    if(repository.error !== undefined && repository.data === null){
        return (
            <>
                <PageBar title='Repository' trail={TRAIL} />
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

    const loaded = repository.data;

    return (
        <>
            <PageBar title={loaded === null ? 'Repository' : displayName(loaded)} trail={TRAIL} />

            <DetailView
                header={loaded === null
                    ? <DetailHeaderSkeleton />
                    : <RepositoryHeader repository={loaded} renameError={rename.error} onRename={(name) => rename.run({ body: { name } })} />}
                tabs={<TabNav label='Repository' items={TABS} />}
                rail={loaded === null ? <DetailRailSkeleton /> : <RepositoryProperties repository={loaded} />}
            >
                <PageBody fill>
                    <Outlet />
                </PageBody>
            </DetailView>
        </>
    );
};

export default RepositoryLayout;
