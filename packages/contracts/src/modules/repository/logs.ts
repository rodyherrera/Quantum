import { gateway } from '@pollium/readable-contracts/gateway';

export interface RuntimeLogsSubscribed{
    repositoryId: number;
}

export interface RuntimeLogLine{
    line: string;
}

export type RuntimeLogServerFrames = {
    'logs.subscribe': RuntimeLogsSubscribed;
    'logs.line': RuntimeLogLine;
    'logs.end': Record<never, never>;
};

export type RuntimeLogMessages = {
    'logs.subscribe': Record<never, never>;
};

export const repositoryLogsChannel = '/repository/:repositoryId/logs';

export const repositoryLogsGateway = (repositoryId: number) =>
    gateway<RuntimeLogServerFrames, RuntimeLogMessages>(`/repository/${repositoryId}/logs`);
