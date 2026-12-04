import { MiddlewareFn } from '@pollium/readable/http/middleware';
import { AuthenticatedRoute } from '@pollium/readable/auth/guards';
import { RequirePermission } from './RequirePermission';
import { TenantRoute } from './TenantRoute';
import type { TenantAction } from './RequirePermission';

export const TenantGuard = (action?: TenantAction): MiddlewareFn => async (req, reply) => {
    await AuthenticatedRoute(req, reply);
    await TenantRoute(req, reply);
    if(action !== undefined) await RequirePermission(action)(req, reply);
};
