import { useQuery } from '@pollium/readable-react/query/useQuery';
import { authRoutes } from '@quantum/contracts/modules/auth/routes';
import type { User } from '@quantum/contracts/modules/user/domain';

/* The signed-in user, shared by every component that shows them: one request for all of them. */
export const useCurrentUser = (): User | null => useQuery(authRoutes.me).data;
