import { useEffect } from 'react';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { prefetchPage } from '@pollium/readable-react/pages/prefetch';
import { BoardSkeleton, FieldsSkeleton } from '@/shared/components/skeletons';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import ErrorState from '@/shared/components/ErrorState';
import CenterState from '@/shared/components/CenterState';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';

/* Before the stack loads its project is unknown, so the trail stops at Applications. */
const LOADING_TRAIL = [{ label: 'Applications', to: '/applications' }];

const SECTIONS: Record<string, string> = {
    overview: 'Overview',
    services: 'Services',
    logs: 'Logs',
    shell: 'Shell',
    environment: 'Environment',
    compose: 'Compose',
    settings: 'Settings'
};

/*
 * A stack's pages. Its sections live in the sidebar and each page draws its own bar, so the layout
 * only loads the stack, hands it to the section on screen, and stands in while it loads or fails.
 */
const InstallLayout = () => {
    const { installId } = useParams<{ installId: string }>();
    const { pathname } = useLocation();
    const section = SECTIONS[pathname.split('/')[3] ?? ''] ?? 'Stack';

    // The stream refreshes the stack as its containers change, so it is not polled while it settles.
    const install = useQuery(templateInstallRoutes.get, { path: { id: Number(installId) } });

    // Every section reads the stack it is handed, so while the stack loads the section's own code loads beside it.
    useEffect(() => {
        void prefetchPage(pathname);
    }, [pathname]);

    if(install.loading && install.data === null){
        return (
            <>
                <PageBar title={section} trail={LOADING_TRAIL} />
                {section === 'Overview' ? <BoardSkeleton stats={5} /> : <PageBody><FieldsSkeleton rows={4} /></PageBody>}
            </>
        );
    }

    if(install.data === null){
        return (
            <>
                <PageBar title={section} trail={LOADING_TRAIL} />
                <CenterState>
                    <ErrorState title='Could not load the stack' description={copy(install.error ?? new Error('TemplateInstall::NotFound')) ?? ''} onRetry={install.reload} />
                </CenterState>
            </>
        );
    }

    return <Outlet context={install.data} />;
};

export default InstallLayout;
