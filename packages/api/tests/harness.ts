import { useApp as useReadableApp } from '@pollium/readable/testing/harness';
import { eventBus } from '@pollium/readable/events/EventBus';
import { createApp } from '@/app';
import JWTService from '@/modules/auth/services/JWTService';

export type { TestApp } from '@pollium/readable/testing/harness';

export const useApp = () => useReadableApp({ createApp: () => createApp(), schema: process.env.DATABASE_SCHEMA });

export const authHeader = (userId: number): Record<string, string> => ({
    authorization: `Bearer ${new JWTService().sign(userId)}`
});

export const flushEvents = () => eventBus.settled();
