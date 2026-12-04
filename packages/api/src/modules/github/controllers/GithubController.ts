import BaseController, { Route } from '@pollium/readable/http/Controller';
import { RedirectResponse } from '@pollium/readable/http/responses';
import { Param, Query } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { AuthenticatedRoute } from '@pollium/readable/auth/guards';
import { GithubErrors } from '@quantum/contracts/modules/github/errors';
import { config } from '@/shared/config';
import { CurrentUser } from '@/modules/auth/middlewares/CurrentUser';
import GithubAccountService from '../services/GithubAccountService';
import GithubOAuthService from '../services/GithubOAuthService';
import GithubRepositoryService from '../services/GithubRepositoryService';
import OAuthStateService from '../services/OAuthStateService';
import { githubRoutes } from '@quantum/contracts/modules/github/routes';
import type { GithubOAuthCallbackQuery } from '@quantum/contracts/modules/github/http';

export default class GithubController extends BaseController{
    #oauth = new GithubOAuthService();
    #state = new OAuthStateService();
    #accounts = new GithubAccountService();
    #repositories = new GithubRepositoryService();

    @Route(githubRoutes.oauthStart)
    @Middleware(AuthenticatedRoute)
    start(@CurrentUser() userId: number){
        return { url: this.#oauth.startUrl(this.#state.issue(userId)) };
    }

    @Route(githubRoutes.oauthCallback)
    async callback(@Query() query: GithubOAuthCallbackQuery){
        const userId = this.#state.consume(query.state ?? '');
        if(!query.code) throw GithubErrors.ExchangeFailed();

        const accessToken = await this.#oauth.exchange(query.code);
        const profile = await this.#accounts.fetchProfile(accessToken);
        await this.#accounts.upsertFromGithub(userId, profile, accessToken);

        return new RedirectResponse(`${config.clientHost}/github/authenticate`);
    }

    @Route(githubRoutes.account)
    @Middleware(AuthenticatedRoute)
    async account(@CurrentUser() userId: number){
        return this.#accounts.present(await this.#accounts.requireForUser(userId));
    }

    @Route(githubRoutes.repositories)
    @Middleware(AuthenticatedRoute)
    repositories(@CurrentUser() userId: number){
        return this.#repositories.listMyRepositories(userId);
    }

    @Route(githubRoutes.branches)
    @Middleware(AuthenticatedRoute)
    branches(@CurrentUser() userId: number, @Param('owner') owner: string, @Param('repo') repo: string){
        return this.#repositories.listBranches(userId, owner, repo);
    }

    @Route(githubRoutes.detect)
    @Middleware(AuthenticatedRoute)
    detect(@CurrentUser() userId: number, @Param('owner') owner: string, @Param('repo') repo: string){
        return this.#repositories.detect(userId, owner, repo);
    }
}
