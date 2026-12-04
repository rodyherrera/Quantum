import { get } from '@pollium/readable-contracts/routing';
import type { GithubAccount, GithubOAuthStart, GithubRepository, RepositoryDetection } from './domain';

export const githubRoutes = {
    oauthStart: get<GithubOAuthStart>('/github/oauth/start'),
    oauthCallback: get<void>('/github/oauth/callback'),
    account: get<GithubAccount>('/github/account'),
    repositories: get<GithubRepository[]>('/github/repository'),
    branches: get<string[]>('/github/repository/:owner/:repo/branches'),
    detect: get<RepositoryDetection>('/github/repository/:owner/:repo/detect')
};
