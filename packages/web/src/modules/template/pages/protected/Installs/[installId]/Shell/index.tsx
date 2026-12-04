import { useOutletContext, useSearchParams } from 'react-router-dom';
import EmptyState from '@/shared/components/EmptyState';
import CenterState from '@/shared/components/CenterState';
import ShellTerminal from '@/shared/components/terminal/ShellTerminal';
import InstallBar from '@/modules/template/components/InstallBar';
import ServicePicker from '@/modules/template/components/ServicePicker';
import { templateTerminalGateway } from '@quantum/contracts/modules/template/gateway';
import { defaultService } from '@/modules/template/utils/default-service';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

/* A session inside one service, edge to edge; which one is picked at the end of the bar. */
const InstallShell = () => {
    const install = useOutletContext<TemplateInstall>();
    const [params, setParams] = useSearchParams();
    const service = params.get('service') ?? defaultService(install);

    if(service === undefined){
        return (
            <>
                <InstallBar title='Shell' />
                <CenterState className='flex-1 py-10'>
                    <EmptyState
                        title='No services yet'
                        description='This stack is still being provisioned. Follow the progress under Overview.'
                        compact
                    />
                </CenterState>
            </>
        );
    }

    return (
        <>
            <InstallBar
                title='Shell'
                actions={<ServicePicker services={install.services} value={service} onChange={(name) => setParams({ service: name })} />}
            />
            <ShellTerminal
                key={service}
                gateway={templateTerminalGateway(install.id)}
                joinPayload={{ service }}
                flush
            />
        </>
    );
};

export default InstallShell;
