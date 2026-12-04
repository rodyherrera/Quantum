import { AuthErrors } from '@quantum/contracts/modules/auth/errors';
import type { FastifyRequest } from 'fastify';

/* Readable keys a principal by a string; Quantum's users are keyed by integers. */
export const principalId = (req: FastifyRequest): number => {
    if(!req.principal) throw AuthErrors.Unauthorized();
    return req.principal.user.id;
};
