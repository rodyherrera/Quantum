import { vi } from 'vitest';
import { clearData } from '@pollium/readable-react/query/data';
import { session } from '@pollium/readable-react/session/session';
import { useTenantStore } from '@/shared/store/tenant';

export const resetStores = (): void => {
    useTenantStore.getState().clear();
    session.end();
    clearData();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
};
