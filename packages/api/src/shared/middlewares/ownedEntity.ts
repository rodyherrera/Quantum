import type { FastifyRequest } from 'fastify';
import type { MiddlewareFn } from '@pollium/readable/http/middleware';
import { parseOrdinal } from '@pollium/readable/http/params';
import { principalId } from '@/modules/auth/middlewares/principalId';
import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import type { Tenant } from '@/modules/organization/contracts/types/fastify';

interface OwnedEntityOptions<T>{
    load: (userId: number, tenant: Tenant, id: number) => Promise<T>;
    assign: (req: FastifyRequest, entity: T) => void;
    missing: () => Error;
}

/* Loads the `:id` entity the caller's tenant may reach, and hands it to the request before the handler runs. */
export const ownedEntity = <T>({ load, assign, missing }: OwnedEntityOptions<T>): MiddlewareFn =>
    async (req) => {
        if(!req.tenant) throw TenancyErrors.ContextMissing();
        const entity = await load(principalId(req), req.tenant, parseOrdinal((req.params as Record<string, string>).id));
        if(entity === null || entity === undefined) throw missing();
        assign(req, entity);
    };
