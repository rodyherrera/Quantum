import { useOutletContext } from 'react-router-dom';
import PageBody from '@/shared/components/layout/PageBody';
import EmptyState from '@/shared/components/EmptyState';
import CenterState from '@/shared/components/CenterState';
import InstallBar from '@/modules/template/components/InstallBar';
import ServicesTable from '@/modules/template/components/ServicesTable';
import { isInstallTransient } from '@/modules/template/utils/install-status';
import { usePublicHost } from '@/shared/hooks/use-public-host';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

/* Every service of the stack with its image, internal address and published ports. */
const InstallServices = () => {
    const install = useOutletContext<TemplateInstall>();
    const host = usePublicHost();

    return (
        <>
            <InstallBar title='Services' />

            {install.services.length > 0 ? (
                <PageBody fill>
                    <ServicesTable host={host} services={install.services} />
                </PageBody>
            ) : (
                <CenterState className='flex-1 py-10'>
                    <EmptyState
                        title='No services yet'
                        description={isInstallTransient(install.status)
                            ? 'They appear here once the stack has been provisioned. Follow the progress under Overview.'
                            : 'The services of this stack appear here once it has been provisioned.'}
                        compact
                    />
                </CenterState>
            )}
        </>
    );
};

export default InstallServices;
