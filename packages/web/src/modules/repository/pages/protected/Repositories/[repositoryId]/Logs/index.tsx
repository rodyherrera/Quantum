import { useParams } from 'react-router-dom';
import LogsTerminal from '@/shared/components/terminal/LogsTerminal';
import { repositoryLogsGateway } from '@quantum/contracts/modules/repository/logs';

const Logs = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    if(!repositoryId) return null;

    return (
        <LogsTerminal
            gateway={repositoryLogsGateway(Number(repositoryId))}
            description='Output from the process serving this deployment.'
        />
    );
};

export default Logs;
