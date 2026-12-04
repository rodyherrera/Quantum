import type { AppOptions } from '@pollium/readable-react/app/mount';
import DashboardLayout from '@/app/layouts/DashboardLayout';
import RouteErrorBoundary from '@/shared/components/routing/RouteErrorBoundary';
import NotFound from '@/shared/components/routing/NotFound';
import PageFallback from '@/shared/components/routing/PageFallback';
import ErrorBoundary from '@/shared/components/ErrorBoundary';
import { organizationGuard } from '@/modules/organization/utils/organization-guard';
import { tenantHeader } from '@/shared/store/tenant';
import { appCopy } from '@/shared/utils/app-copy';
import { env } from '@/shared/config/env';

export const appOptions = {
    name: 'quantum',
    apiUrl: env.apiUrl,
    pages: import.meta.glob('/src/modules/*/pages/**/{index,layout}.tsx'),
    layout: DashboardLayout,
    frame: RouteErrorBoundary,
    notFound: NotFound,
    pending: <PageFallback />,
    signIn: '/sign-in',
    home: '/applications',
    guards: { protected: [organizationGuard] },
    copy: appCopy,
    onRequest: tenantHeader,
    wrap: (app) => <ErrorBoundary>{app}</ErrorBoundary>
} satisfies AppOptions;
