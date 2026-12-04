import { createParamDecorator } from '@pollium/readable/http/params';
import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import type { Tenant as RequestTenant } from '../contracts/types/fastify';

export type Tenant = RequestTenant;

export const Tenant = (): ParameterDecorator => createParamDecorator((req) => {
    if(!req.tenant) throw TenancyErrors.ContextMissing();
    return req.tenant;
});
