import { createHmac, timingSafeEqual } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import { RawResponse } from '@pollium/readable/http/responses';
import type { FastifyRequest } from 'fastify';
import type { Readable } from 'node:stream';

/* A webhook delivery as GitHub signed it: the bytes the signature covers, and the JSON they hold. */
export interface GithubDelivery{
    raw: Buffer;
    payload: unknown;
}

/* Reads the body of a route mounted with `{ body: 'stream' }`, unparsed, so its signature can be checked. */
export const readDelivery = async (req: FastifyRequest): Promise<GithubDelivery> => {
    const raw = await buffer(req.body as Readable);
    try{
        return { raw, payload: JSON.parse(raw.toString('utf8')) };
    }catch{
        return { raw, payload: null };
    }
};

export const isSignedWith = (secret: string, signature: string | undefined, raw: Buffer): boolean => {
    if(signature === undefined) return false;
    const expected = Buffer.from('sha256=' + createHmac('sha256', secret).update(raw).digest('hex'));
    const received = Buffer.from(signature);
    return received.length === expected.length && timingSafeEqual(received, expected);
};

/* A webhook answers 200 or 202 by what it did, which a handler's return value cannot say on its own. */
export const deliveryAnswer = (status: number, outcome: unknown): RawResponse =>
    new RawResponse(JSON.stringify({ data: outcome }), 'application/json', status);
