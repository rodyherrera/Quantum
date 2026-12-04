import { useOutletContext } from 'react-router-dom';
import PageBar from '@/shared/components/layout/PageBar';
import type { ReactNode } from 'react';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

interface InstallBarProps{
    title: string;
    children?: ReactNode;
    center?: ReactNode;
    actions?: ReactNode;
}

/* The page bar of every stack page: Applications › the stack › the section on screen. */
const InstallBar = ({ title, ...slots }: InstallBarProps) => {
    const install = useOutletContext<TemplateInstall>();

    return (
        <PageBar
            title={title}
            trail={[
                { label: 'Applications', to: `/applications?project=${install.projectId}` },
                { label: install.name, to: `/installs/${install.id}/overview` }
            ]}
            {...slots}
        />
    );
};

export default InstallBar;
