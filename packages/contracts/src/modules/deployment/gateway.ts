import { gateway } from '@pollium/readable-contracts/gateway';
import type { DeploymentLogFrame, DeploymentStatusFrame } from './domain';

export interface DeploymentSubscribed{
    repositoryId: number;
}

export type DeploymentServerFrames = {
    'subscribe': DeploymentSubscribed;
    'deployment.statusChanged': DeploymentStatusFrame;
    'deployment.completed': DeploymentStatusFrame;
    'deployment.log': DeploymentLogFrame;
};

export type DeploymentMessages = {
    'subscribe': { repositoryId: number };
};

export const deploymentGateway = gateway<DeploymentServerFrames, DeploymentMessages>('/deployment/stream');
