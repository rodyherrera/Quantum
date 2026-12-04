import { gateway } from '@pollium/readable-contracts/gateway';
import type { TerminalInputPayload, TerminalResizePayload, TerminalServerFrames } from '../repository/gateway';
import type { RuntimeLogServerFrames } from '../repository/logs';

/* Which service of the stack to open; its first service when unset. */
export interface StackServiceTarget{
    service?: string;
}

export interface StackTerminalJoined{
    templateInstallId: number;
    container: string;
}

export type StackTerminalFrames = Omit<TerminalServerFrames, 'terminal.join'> & {
    'terminal.join': StackTerminalJoined;
};

export type StackTerminalMessages = {
    'terminal.join': StackServiceTarget;
    'terminal.input': TerminalInputPayload;
    'terminal.resize': TerminalResizePayload;
};

export type StackLogFrames = Omit<RuntimeLogServerFrames, 'logs.subscribe'> & {
    'logs.subscribe': StackTerminalJoined;
};

export type StackLogMessages = {
    'logs.subscribe': StackServiceTarget;
};

export const templateTerminalChannel = '/template/install/:installId/terminal';

export const templateTerminalGateway = (installId: number) =>
    gateway<StackTerminalFrames, StackTerminalMessages>(`/template/install/${installId}/terminal`);

export const templateLogsChannel = '/template/install/:installId/logs';

export const templateLogsGateway = (installId: number) =>
    gateway<StackLogFrames, StackLogMessages>(`/template/install/${installId}/logs`);
