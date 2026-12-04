import { useParams } from 'react-router-dom';
import ShellTerminal from '@/shared/components/terminal/ShellTerminal';
import { repositoryTerminalGateway } from '@quantum/contracts/modules/repository/gateway';

const Shell = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    if(!repositoryId) return null;

    return (
        <ShellTerminal
            gateway={repositoryTerminalGateway(Number(repositoryId))}
            description={`Interactive terminal session for repository #${repositoryId}.`}
        />
    );
};

export default Shell;
