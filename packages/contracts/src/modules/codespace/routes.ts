import { del, get, post } from '@pollium/readable-contracts/routing';
import type { CreateCodespaceInput } from './http';
import type { Codespace, CodespaceAccess } from './domain';

export const codespaceRoutes = {
    list: get<Codespace[]>('/codespace'),
    create: post<CreateCodespaceInput, Codespace>('/codespace'),
    access: get<CodespaceAccess>('/codespace/:id/access'),
    remove: del('/codespace/:id'),
    forRepository: get<Codespace>('/codespace/repository/:repositoryId'),
    openForRepository: post<never, Codespace>('/codespace/repository/:repositoryId'),
    forInstall: get<Codespace>('/codespace/install/:installId'),
    openForInstall: post<never, Codespace>('/codespace/install/:installId'),
    stop: post<never, Codespace>('/codespace/:id/stop')
};
