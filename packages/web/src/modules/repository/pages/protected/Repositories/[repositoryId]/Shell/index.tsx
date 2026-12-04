import { useParams } from 'react-router-dom';
import ShellTerminal from '@/shared/components/terminal/ShellTerminal';
import RepositoryBar from '@/modules/repository/components/RepositoryBar';
import { repositoryTerminalGateway } from '@quantum/contracts/modules/repository/gateway';

const Shell = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    if(!repositoryId) return null;

    return (
        <>
            <RepositoryBar title='Shell' />
            <ShellTerminal gateway={repositoryTerminalGateway(Number(repositoryId))} flush />
        </>
    );
};

export default Shell;
