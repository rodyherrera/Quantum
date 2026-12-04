import PageBody from '@/shared/components/layout/PageBody';
import RepositoryBar from '@/modules/repository/components/RepositoryBar';
import { useState } from 'react';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { useChannel } from '@pollium/readable-react/live/useChannel';
import { setData } from '@pollium/readable-react/query/data';
import { TableSkeleton } from '@/shared/components/skeletons';
import { useParams, useSearchParams } from 'react-router-dom';
import { Button } from '@heroui/react';
import ListPageShell from '@/shared/components/ListPageShell';
import EmptyState from '@/shared/components/EmptyState';
import CenterState from '@/shared/components/CenterState';
import InlineError from '@/shared/components/InlineError';
import DeleteConfirmDialog from '@/shared/components/DeleteConfirmDialog';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import DeploymentPipelinePanel from '@/modules/repository/components/DeploymentPipelinePanel';
import DeploymentsTable from '@/modules/repository/components/DeploymentsTable';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { deploymentRoutes } from '@quantum/contracts/modules/deployment/routes';
import { deploymentGateway } from '@quantum/contracts/modules/deployment/gateway';
import { activityRoutes } from '@quantum/contracts/modules/activity/routes';
import { activityGateway } from '@quantum/contracts/modules/activity/gateway';
import { isDeploymentInProgress } from '@/modules/repository/utils/deployment-status';
import { isContainerRunning } from '@/modules/application/utils/container-status';
import { repositoryDetailCopy as copy } from '@/modules/repository/utils/error-messages';
import { RepositoryOperation } from '@quantum/contracts/modules/repository/domain';
import type { Deployment, DeploymentStatusFrame } from '@quantum/contracts/modules/deployment/domain';
import type { Repository } from '@quantum/contracts/modules/repository/domain';

const LOG_LINE_LIMIT = 200;

interface DeploymentsHeaderProps{
    repository: Repository;
    isOperating: boolean;
    onOperate: (operation: RepositoryOperation) => void;
}

const DeploymentsHeader = ({ repository, isOperating, onOperate }: DeploymentsHeaderProps) => {
    const isRunning = isContainerRunning(repository.containerStatus);

    return (
        <div className='flex flex-wrap items-center justify-between gap-3'>
            <p className='text-subtle'>Every deployment of {repository.alias}, newest first.</p>

            <div className='flex flex-wrap items-center gap-1.5'>
                <Button
                    size='sm'
                    variant='secondary'
                    isDisabled={isRunning || isOperating}
                    onPress={() => onOperate(RepositoryOperation.Start)}
                >
                    Start
                </Button>
                <Button
                    size='sm'
                    variant='secondary'
                    isDisabled={!isRunning || isOperating}
                    onPress={() => onOperate(RepositoryOperation.Stop)}
                >
                    Stop
                </Button>
                <Button size='sm' variant='secondary' isDisabled={isOperating} onPress={() => onOperate(RepositoryOperation.Restart)}>
                    Restart
                </Button>
            </div>
        </div>
    );
};

interface RollbackDeploymentDialogProps{
    deployment: Deployment | null;
    onClose: () => void;
}

const RollbackDeploymentDialog = ({ deployment, onClose }: RollbackDeploymentDialogProps) => {
    const rollback = useMutation(repositoryRoutes.rollback, { invalidates: [deploymentRoutes.listByRepository] });

    const handleConfirm = async () => {
        if(deployment === null) return;

        const rolledBack = await rollback
            .run({ path: { id: deployment.repositoryId, deploymentId: deployment.id } })
            .then(() => true, () => false);
        if(rolledBack) onClose();
    };

    return (
        <ConfirmDialog
            isOpen={deployment !== null}
            onOpenChange={(isOpen) => { if(!isOpen) onClose(); }}
            title='Roll back deployment'
            description='This redeploys the artifact from this deployment, replacing the currently running version.'
            confirmLabel='Roll back'
            isPending={rollback.loading}
            error={copy(rollback.error)}
            onConfirm={() => { void handleConfirm(); }}
        />
    );
};

interface DeleteDeploymentDialogProps{
    deployment: Deployment | null;
    onClose: () => void;
}

const DeleteDeploymentDialog = ({ deployment, onClose }: DeleteDeploymentDialogProps) => (
    <DeleteConfirmDialog
        isOpen={deployment !== null}
        title='Delete deployment'
        description='This permanently deletes this deployment record. This action cannot be undone.'
        endpoint={deploymentRoutes.remove}
        entityId={deployment?.id ?? null}
        invalidates={[deploymentRoutes.listByRepository]}
        copy={copy}
        onClose={onClose}
    />
);

const Deployments = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const id = Number(repositoryId);
    const [searchParams, setSearchParams] = useSearchParams();

    const repository = useQuery(repositoryRoutes.get, { path: { id } });
    const deploymentsQuery = useQuery(deploymentRoutes.listByRepository, { path: { repositoryId: id } });

    const [activeJobId, setActiveJobId] = useState<string | null>(() => searchParams.get('job'));
    const [pipelineDone, setPipelineDone] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const [rollbackTarget, setRollbackTarget] = useState<Deployment | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Deployment | null>(null);

    const operate = useMutation(deploymentRoutes.operate, { path: { repositoryId: id } });

    const handleOperate = async (operation: RepositoryOperation) => {
        const accepted = await operate.run({ body: { operation } }).then((result) => result, () => null);
        if(accepted === null) return;

        setActiveJobId(String(accepted.jobId));
        setPipelineDone(false);
        setLogs([]);
    };

    const handleStatusFrame = (frame: DeploymentStatusFrame) => {
        deploymentsQuery.reload();
        if(!isDeploymentInProgress(frame.status)) setPipelineDone(true);
    };

    useChannel(deploymentGateway, {
        'deployment.statusChanged': handleStatusFrame,
        'deployment.completed': handleStatusFrame,
        'deployment.log': (frame) => setLogs((previous) => [...previous, frame.line].slice(-LOG_LINE_LIMIT))
    }, { join: ['subscribe', { repositoryId: id }] });

    // The steps of the job on screen: what happened before the page opened, then each new one as it lands.
    const stepsTarget = activeJobId !== null && { query: { correlationId: activeJobId } };
    const stepsQuery = useQuery(activityRoutes.list, stepsTarget);
    const steps = stepsQuery.data?.items ?? [];

    useChannel(activityGateway, {
        'activity.created': (event) => {
            if(stepsTarget === false || event.correlationId !== activeJobId) return;
            setData(activityRoutes.list, stepsTarget, (page) => page && { ...page, items: [...page.items, event] });
        }
    }, { join: ['subscribe', {}] });

    const handleDismiss = () => {
        setActiveJobId(null);
        setSearchParams((previous) => {
            if(!previous.has('job')) return previous;
            const next = new URLSearchParams(previous);
            next.delete('job');
            return next;
        }, { replace: true });
    };

    if(repository.data === null || deploymentsQuery.data === null){
        const failedRepository = repository.error !== undefined;

        return (
            <ListPageShell
                fill
                loading={repository.error === undefined && deploymentsQuery.error === undefined}
                skeleton={<TableSkeleton columns={5} />}
                error={repository.error ?? deploymentsQuery.error}
                errorTitle={failedRepository ? 'Could not load repository' : 'Could not load deployments'}
                getErrorDescription={copy}
                onRetry={failedRepository ? repository.reload : deploymentsQuery.reload}
            />
        );
    }

    const deployments = deploymentsQuery.data;

    return (
        <div className='flex min-h-0 flex-1 flex-col gap-4'>
            <DeploymentsHeader
                repository={repository.data}
                isOperating={operate.loading}
                onOperate={(operation) => { void handleOperate(operation); }}
            />

            {operate.error !== undefined && <InlineError>{copy(operate.error)}</InlineError>}

            {activeJobId && (
                <DeploymentPipelinePanel steps={steps} logs={logs} done={pipelineDone} onDismiss={handleDismiss} />
            )}

            {deployments.length === 0 ? (
                !activeJobId && (
                    <CenterState>
                        <EmptyState
                            title='No deployments yet'
                            description='Start this application to create its first deployment.'
                        />
                    </CenterState>
                )
            ) : (
                <DeploymentsTable deployments={deployments} onRollback={setRollbackTarget} onDelete={setDeleteTarget} />
            )}

            <RollbackDeploymentDialog
                deployment={rollbackTarget}
                onClose={() => setRollbackTarget(null)}
            />

            <DeleteDeploymentDialog
                deployment={deleteTarget}
                onClose={() => setDeleteTarget(null)}
            />
        </div>
    );
};

/* Each repository page draws its own bar, since the sections moved to the sidebar. */
const DeploymentsPage = () => (
    <>
        <RepositoryBar title='Deployments' />
        <PageBody fill>
            <Deployments />
        </PageBody>
    </>
);

export default DeploymentsPage;
