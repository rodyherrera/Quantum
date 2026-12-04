import { del, get, post } from '@pollium/readable-contracts/routing';
import type { ConnectionStringOutput, CreateDatabaseInput, RestoreDatabaseInput } from './http';
import type { Database } from './domain';

export const databaseRoutes = {
    listByProject: get<Database[]>('/database/project/:projectId'),
    get: get<Database>('/database/:id'),
    create: post<CreateDatabaseInput, Database>('/database/project/:projectId'),
    remove: del('/database/:id'),
    backup: post<never>('/database/:id/backup'),
    restore: post<RestoreDatabaseInput>('/database/:id/restore'),
    connectionString: get<ConnectionStringOutput>('/database/:id/connection-string')
};
