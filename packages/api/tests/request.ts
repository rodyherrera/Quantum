import { request as readableRequest, type RequestOptions as ReadableRequestOptions } from '@pollium/readable/testing/request';
import type { FastifyInstance } from 'fastify';
import type { Endpoint } from '@pollium/readable-contracts/routing';

export { expectError, route, type TestResponse } from '@pollium/readable/testing/request';

/* Readable signs a test request in as a string id; Quantum's users are keyed by integers. */
export interface RequestOptions<I> extends Omit<ReadableRequestOptions<I>, 'as'>{
    as?: number;
}

export const request = <I, O>(app: FastifyInstance, endpoint: Endpoint<I, O>, { as, ...options }: RequestOptions<I> = {}) =>
    readableRequest(app, endpoint, { ...options, as: as === undefined ? undefined : String(as) });
