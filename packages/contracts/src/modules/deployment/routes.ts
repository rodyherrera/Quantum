import { del, get, patch, post } from '@pollium/readable-contracts/routing';
import type { UpdateDeploymentInput } from './http';
import type { RepositoryOperationInput } from '../repository/http';
import type { Deployment, DeploymentAccepted, DeploymentEnvironment } from './domain';

export const deploymentRoutes = {
    listByRepository: get<Deployment[]>('/deployment/repository/:repositoryId'),
    environment: get<DeploymentEnvironment>('/deployment/repository/:repositoryId/environment'),
    operate: post<RepositoryOperationInput, DeploymentAccepted>('/deployment/repository/:repositoryId/operation'),
    update: patch<UpdateDeploymentInput, Deployment>('/deployment/:id'),
    remove: del('/deployment/:id')
};
