import { create } from 'zustand';
import { clearData } from '@pollium/readable-react/query/data';
import { createPersistentStore } from '@/shared/store/persistent';
import type { RequestHook } from '@pollium/readable-react/app/config';

export interface TenantState{
    currentOrganizationId: number | null;
    setOrganizationId: (organizationId: number) => void;
    clear: () => void;
}

const storage = createPersistentStore<number>(
    'qt-org',
    (organizationId) => String(organizationId),
    (stored) => {
        if(stored === null) return null;

        const parsed = Number(stored);
        return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    }
);

/*
 * Every answer is read for one organization, and the header that picks it is not part of a query's
 * key, so changing organization forgets them all: the queries on screen ask again for the new one.
 */
const switchTo = (organizationId: number | null) => {
    if(useTenantStore.getState().currentOrganizationId === organizationId) return;
    useTenantStore.setState({ currentOrganizationId: organizationId });
    clearData();
};

export const useTenantStore = create<TenantState>(() => ({
    currentOrganizationId: storage.read(),
    setOrganizationId: (organizationId) => {
        storage.write(organizationId);
        switchTo(organizationId);
    },
    clear: () => {
        storage.write(null);
        switchTo(null);
    }
}));

storage.subscribe(switchTo);

export const tenantHeader: RequestHook = (init) => {
    const organizationId = useTenantStore.getState().currentOrganizationId;
    if(organizationId !== null) init.headers['x-organization-id'] = String(organizationId);
};
