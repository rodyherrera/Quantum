import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useChannel } from '@pollium/readable-react/live/useChannel';
import { setData } from '@pollium/readable-react/query/data';
import DeploymentSteps from '@/modules/template/components/DeploymentSteps';
import { LinesSkeleton } from '@/shared/components/skeletons';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { activityGateway } from '@quantum/contracts/modules/activity/gateway';
import { latestRun } from '@/modules/template/utils/deployment-run';

/* Each step of a deploy that is running lands here the moment the orchestrator records it, newest first. */
const FollowActivity = ({ installId }: { installId: number }) => {
    useChannel(activityGateway, {
        'activity.created': (event) => {
            if(event.meta.templateInstallId !== installId) return;
            setData(templateInstallRoutes.activity, { path: { id: installId } }, (events) => events && [event, ...events]);
        }
    }, { join: ['subscribe', {}] });

    return null;
};

interface DeploymentProgressProps{
    installId: number;
    active: boolean;
}

const DeploymentProgress = ({ installId, active }: DeploymentProgressProps) => {
    const activity = useQuery(templateInstallRoutes.activity, { path: { id: installId } });

    const follow = active ? <FollowActivity installId={installId} /> : null;
    if(activity.loading && activity.data === null) return <>{follow}<LinesSkeleton lines={3} /></>;

    const steps = latestRun(activity.data ?? []);

    return (
        <>
            {follow}
            {steps.length === 0 ? null : <DeploymentSteps steps={steps} />}
        </>
    );
};

export default DeploymentProgress;
