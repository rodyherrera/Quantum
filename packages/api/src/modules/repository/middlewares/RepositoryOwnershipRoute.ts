import { createParamDecorator } from '@pollium/readable/http/params';
import { RepositoryErrors } from '@quantum/contracts/modules/repository/errors';
import { ownedEntity } from '@/shared/middlewares/ownedEntity';
import RepositoryService from '../services/RepositoryService';
import type Repository from '../models/Repository';

export const RepositoryOwnershipRoute = ownedEntity<Repository>({
    load: (userId, tenant, id) => new RepositoryService().getOwned(userId, tenant, id),
    assign: (req, repository) => {
        req.repository = repository;
    },
    missing: RepositoryErrors.NotFound
});

export const OwnedRepository = (): ParameterDecorator => createParamDecorator((req) => {
    if(!req.repository) throw RepositoryErrors.NotFound();
    return req.repository;
});
