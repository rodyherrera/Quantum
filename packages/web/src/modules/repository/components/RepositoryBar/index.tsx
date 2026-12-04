import { useParams } from 'react-router-dom';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import PageBar from '@/shared/components/layout/PageBar';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { displayName } from '@/modules/repository/utils/repository-display';
import type { ReactNode } from 'react';

interface RepositoryBarProps{
    title: string;
    children?: ReactNode;
    center?: ReactNode;
    actions?: ReactNode;
}

/* The page bar of every repository page: Applications › the repository › the section on screen. */
const RepositoryBar = ({ title, ...slots }: RepositoryBarProps) => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const repository = useQuery(repositoryRoutes.get, { path: { id: Number(repositoryId) } });

    return (
        <PageBar
            title={title}
            trail={[
                { label: 'Applications', to: '/applications' },
                { label: repository.data === null ? 'Repository' : displayName(repository.data), to: `/repositories/${repositoryId}/overview` }
            ]}
            {...slots}
        />
    );
};

export default RepositoryBar;
