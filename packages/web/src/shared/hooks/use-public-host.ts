import { useQuery } from '@pollium/readable-react/query/useQuery';
import { serverRoutes } from '@quantum/contracts/modules/server/routes';

const fallbackHost = (): string => (typeof window === 'undefined' ? 'localhost' : window.location.hostname);

/* The address never changes while the server runs, so every component shares one answer for good. */
export const usePublicHost = (): string => {
    const address = useQuery(serverRoutes.publicAddress, {}, { staleMs: Infinity });
    return address.data?.host ?? fallbackHost();
};

export const portUrl = (host: string, externalPort: number): string => `http://${host}:${externalPort}`;
