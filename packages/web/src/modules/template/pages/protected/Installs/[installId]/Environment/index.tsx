import { useRef } from 'react';
import { FieldsSkeleton } from '@/shared/components/skeletons';
import { useOutletContext, useParams } from 'react-router-dom';
import PageBody from '@/shared/components/layout/PageBody';
import InstallBar from '@/modules/template/components/InstallBar';
import ErrorState from '@/shared/components/ErrorState';
import CenterState from '@/shared/components/CenterState';
import EnvironmentVariablesEditor from '@/shared/components/EnvironmentVariablesEditor';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { ServiceEnvironment, TemplateInstall } from '@quantum/contracts/modules/template/domain';

const EnvironmentBody = () => {
    const { installId } = useParams<{ installId: string }>();
    const id = Number(installId);
    const install = useOutletContext<TemplateInstall>();
    const environment = useQuery(templateInstallRoutes.environment, { path: { id } });
    const update = useMutation(templateInstallRoutes.updateEnvironment, { path: { id } });
    const overrides = useRef<ServiceEnvironment>(install.environment);

    if(environment.loading && environment.data === null){
        return <PageBody><FieldsSkeleton rows={4} /></PageBody>;
    }

    if(environment.data === null){
        return (
            <CenterState className='flex-1 py-10'>
                <ErrorState
                    title='Could not load environment variables'
                    description={copy(environment.error ?? new Error('TemplateInstall::NotFound')) ?? ''}
                    onRetry={environment.reload}
                />
            </CenterState>
        );
    }

    const save = (service: string) => async (variables: Record<string, string>) => {
        const next = { ...overrides.current, [service]: variables };
        overrides.current = next;
        await update.run({ body: { environment: next } });
    };

    return (
        <PageBody className='flex flex-col gap-5'>
            <p className='max-w-[60ch] text-muted'>
                One set of variables per service. Changes are saved automatically and applied the next time the
                services are redeployed.
            </p>

            {environment.data.services.map((service) => (
                <EnvironmentVariablesEditor
                    key={service.name}
                    title={service.name}
                    variables={service.environmentVariables}
                    save={save(service.name)}
                    getErrorMessage={copy}
                    description={`Environment of the ${service.name} container.`}
                    emptyDescription={`Add a variable to make it available to the ${service.name} container.`}
                    fills={false}
                />
            ))}
        </PageBody>
    );
};

const InstallEnvironment = () => (
    <>
        <InstallBar title='Environment' />
        <EnvironmentBody />
    </>
);

export default InstallEnvironment;
