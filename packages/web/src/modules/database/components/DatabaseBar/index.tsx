import { useOutletContext } from 'react-router-dom';
import PageBar from '@/shared/components/layout/PageBar';
import type { ReactNode } from 'react';
import type { Database } from '@quantum/contracts/modules/database/domain';

interface DatabaseBarProps{
    title: string;
    children?: ReactNode;
    actions?: ReactNode;
}

/* The page bar of a database: Applications › the database › the section on screen. */
const DatabaseBar = ({ title, ...slots }: DatabaseBarProps) => {
    const database = useOutletContext<Database>();

    return (
        <PageBar
            title={title}
            trail={[
                { label: 'Applications', to: `/applications?project=${database.projectId}` },
                { label: database.name, to: `/databases/${database.id}/overview` }
            ]}
            {...slots}
        />
    );
};

export default DatabaseBar;
