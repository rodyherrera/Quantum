import multipart from '@fastify/multipart';
import { readable, type ReadableOptions } from '@pollium/readable/app/readable';
import type { Transport } from '@pollium/readable/events/Transport';
import { config } from '@/shared/config';
import { authenticate } from '@/modules/auth/services/authenticate';
import JWTService from '@/modules/auth/services/JWTService';
import { ResourceChangeSubscriber } from '@/modules/resource/services/ResourceChangeSubscriber';
import { startOrchestrator } from '@/modules/deployment/orchestrator/bootstrap';

/*
 * Quantum runs one api process, so every event and room send already reaches every listener where it is
 * made. Readable would otherwise carry them over Postgres LISTEN/NOTIFY, one round trip per build log line.
 */
const thisProcessOnly: Transport = {
    publish: async () => {},
    subscribe: async () => {},
    close: async () => {}
};

export const createApp = (options: Pick<ReadableOptions, 'modules'> = {}) =>
    readable({
        ...options,
        transport: thisProcessOnly,
        authenticate,
        signTestToken: (as) => new JWTService().sign(Number(as)),
        database: { subscribers: [ResourceChangeSubscriber] },
        plugins: async (fastify) => {
            await fastify.register(multipart, { limits: { fileSize: config.maxUploadBytes } });
        },
        afterMount: () => startOrchestrator()
    });
