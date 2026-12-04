import { lazy, Suspense } from 'react';
import type { ComponentType, ReactElement } from 'react';
import PageFallback from '@/shared/components/routing/PageFallback';

export const lazyPage = (load: () => Promise<{ default: ComponentType }>): ReactElement => {
    const Page = lazy(load);
    return <Suspense fallback={<PageFallback />}><Page /></Suspense>;
};
