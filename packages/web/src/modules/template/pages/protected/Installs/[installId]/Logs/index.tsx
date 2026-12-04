import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import EmptyState from '@/shared/components/EmptyState';
import CenterState from '@/shared/components/CenterState';
import LogsTerminal from '@/shared/components/terminal/LogsTerminal';
import SearchInput from '@/shared/components/forms/SearchInput';
import InstallBar from '@/modules/template/components/InstallBar';
import ServicePicker from '@/modules/template/components/ServicePicker';
import { templateLogsGateway } from '@quantum/contracts/modules/template/gateway';
import { defaultService } from '@/modules/template/utils/default-service';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

/* One service's output at a time, edge to edge; the filter sits in the middle of the bar, the service picker at its end. */
const InstallLogs = () => {
    const install = useOutletContext<TemplateInstall>();
    const [params, setParams] = useSearchParams();
    const [filter, setFilter] = useState('');
    const service = params.get('service') ?? defaultService(install);

    if(service === undefined){
        return (
            <>
                <InstallBar title='Logs' />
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
                title='Logs'
                center={<SearchInput label='Filter lines' value={filter} onChange={setFilter} placeholder='Filter lines' className='w-full' />}
                actions={<ServicePicker services={install.services} value={service} onChange={(name) => setParams({ service: name })} />}
            />
            <LogsTerminal
                key={service}
                gateway={templateLogsGateway(install.id)}
                subscribePayload={{ service }}
                filter={filter}
                flush
            />
        </>
    );
};

export default InstallLogs;
