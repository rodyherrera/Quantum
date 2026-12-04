import { createParamDecorator } from '@pollium/readable/http/params';
import { DeploymentErrors } from '@quantum/contracts/modules/deployment/errors';
import { ownedEntity } from '@/shared/middlewares/ownedEntity';
import DeploymentService from '../services/DeploymentService';
import type Deployment from '../models/Deployment';

export const DeploymentOwnershipRoute = ownedEntity<Deployment>({
    load: (userId, tenant, id) => new DeploymentService().getOwned(userId, tenant, id),
    assign: (req, deployment) => {
        req.deployment = deployment;
    },
    missing: DeploymentErrors.NotFound
});

export const OwnedDeployment = (): ParameterDecorator => createParamDecorator((req) => {
    if(!req.deployment) throw DeploymentErrors.NotFound();
    return req.deployment;
});
