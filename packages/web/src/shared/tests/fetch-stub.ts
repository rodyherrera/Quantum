import { vi } from 'vitest';

export const capturedRequests: Request[] = [];

export const toRequest = (input: unknown, init?: RequestInit): Request => {
    if (input instanceof Request) {
        return input;
    }

    return new Request(new URL(String(input), 'http://localhost/'), init);
};

export const respondWith = (status: number, body?: unknown): void => {
    vi.stubGlobal('fetch', vi.fn(async (input: unknown, init?: RequestInit) => {
        const request = toRequest(input, init);

        capturedRequests.push(request);

        if (body === undefined) {
            return new Response(null, { status });
        }

        return new Response(JSON.stringify(body), { status });
    }));
};

export const resetFetchStub = (): void => {
    capturedRequests.length = 0;
    vi.unstubAllGlobals();
};

export type StubAnswer = [status: number, body?: unknown];

/* Answers each `METHOD /path` with its own status and body, the way the api would; anything else is a 404. */
export const routeFetch = (routes: Readonly<Record<string, StubAnswer>>) => {
    const handler = vi.fn(async (input: unknown, init?: RequestInit) => {
        const request = toRequest(input, init);
        capturedRequests.push(request);

        const { pathname } = new URL(request.url);
        const answer = routes[`${request.method} ${pathname}`] ?? [404, { error: 'Request::NotFound' }];
        const [status, body] = answer;
        return body === undefined ? new Response(null, { status }) : new Response(JSON.stringify(body), { status });
    });
    vi.stubGlobal('fetch', handler);
    return handler;
};
