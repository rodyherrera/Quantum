import { gateway } from '@pollium/readable-contracts/gateway';

export interface TerminalResizePayload{
    cols: number;
    rows: number;
}

export interface TerminalInputPayload{
    input: string;
}

export interface TerminalJoined{
    repositoryId: number;
}

export interface TerminalExit{
    code: number;
}

export type TerminalServerFrames = {
    'terminal.join': TerminalJoined;
    'terminal.output': string;
    'terminal.exit': TerminalExit;
};

export type TerminalMessages = {
    'terminal.join': Record<never, never>;
    'terminal.input': TerminalInputPayload;
    'terminal.resize': TerminalResizePayload;
};

/* The channel the api mounts; a client opens one socket per repository, at its own path. */
export const repositoryTerminalChannel = '/repository/:repositoryId/terminal';

export const repositoryTerminalGateway = (repositoryId: number) =>
    gateway<TerminalServerFrames, TerminalMessages>(`/repository/${repositoryId}/terminal`);
