import { useQuery } from '@pollium/readable-react/query/useQuery';
import { githubRoutes } from '@quantum/contracts/modules/github/routes';

/*
 * The connected account and its repositories, asked for together: an account that is not connected
 * refuses both, so nothing is gained by waiting for the first before sending the second.
 */
export const useGithubRepositories = () => {
    const account = useQuery(githubRoutes.account);
    const repositories = useQuery(githubRoutes.repositories);

    return {
        account,
        repositories,
        loading: (account.loading && account.data === null) || (account.error === undefined && repositories.loading && repositories.data === null),
        connected: account.error === undefined
    };
};
