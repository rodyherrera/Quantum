import { useState } from 'react';
import { useParams } from 'react-router-dom';
import LogsTerminal from '@/shared/components/terminal/LogsTerminal';
import SearchInput from '@/shared/components/forms/SearchInput';
import RepositoryBar from '@/modules/repository/components/RepositoryBar';
import { repositoryLogsGateway } from '@quantum/contracts/modules/repository/logs';

/* The output of the running deployment, edge to edge; the filter sits in the middle of the bar. */
const Logs = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const [filter, setFilter] = useState('');
    if(!repositoryId) return null;

    return (
        <>
            <RepositoryBar
                title='Logs'
                center={<SearchInput label='Filter lines' value={filter} onChange={setFilter} placeholder='Filter lines' className='w-full' />}
            />
            <LogsTerminal gateway={repositoryLogsGateway(Number(repositoryId))} filter={filter} flush />
        </>
    );
};

export default Logs;
