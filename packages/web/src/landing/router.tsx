import { createBrowserRouter, Navigate } from 'react-router-dom';
import { withViewTransitions } from '@/app/with-view-transitions';
import { lazyPage as page } from '@/landing/lazy-page';
import RouteErrorBoundary from '@/shared/components/routing/RouteErrorBoundary';

/* The public site, built and hosted apart from the dashboard: a self-hosted Quantum never ships it. */
export const router = withViewTransitions(createBrowserRouter([{
    element: <RouteErrorBoundary />,
    children: [
        { index: true, element: page(() => import('@/landing/pages/Landing')) },
        { path: 'get-started', element: page(() => import('@/landing/pages/GetStarted')) },
        { path: '*', element: <Navigate to='/' replace /> }
    ]
}]));
