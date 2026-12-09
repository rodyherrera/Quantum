import multipart from '@fastify/multipart';
import { readable, type ReadableOptions } from '@pollium/readable/app/readable';
import type { Transport } from '@pollium/readable/events/Transport';
import { config } from '@/shared/config';
import { authenticate } from '@/modules/auth/services/authenticate';
import JWTService from '@/modules/auth/services/JWTService';
import { ResourceChangeSubscriber } from '@/modules/resource/services/ResourceChangeSubscriber';
import { startOrchestrator } from '@/modules/deployment/orchestrator/bootstrap';
import { FlattenProjects1796774400000 } from '@/shared/migrations/FlattenProjects1796774400000';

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
        /*
         * The schema follows the models through synchronize. A migration is for what synchronize cannot do
         * alone, and TypeORM runs them first, so the rows already fit the schema synchronize then writes.
         */
        migrations: { migrations: [FlattenProjects1796774400000], tableName: 'migrations' },
        database: { subscribers: [ResourceChangeSubscriber], migrationsRun: true },
        plugins: async (fastify) => {
            await fastify.register(multipart, { limits: { fileSize: config.maxUploadBytes } });
        },
        afterMount: () => startOrchestrator()
    });
