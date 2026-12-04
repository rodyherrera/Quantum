import { eventBus } from '@pollium/readable/events/EventBus';
import { GithubErrors } from '@quantum/contracts/modules/github/errors';
import { Octokit } from '@octokit/rest';
import { config } from '@/shared/config';
import { secretCipher } from '@/shared/services/SecretCipher';
import GithubAccount from '../models/GithubAccount';
import type { GithubUserProfile } from '../contracts/domain/github';
import type { GithubAccount as GithubAccountPayload } from '@quantum/contracts/modules/github/domain';

/*
 * The scopes a token was granted change only when the user connects again, which saves the account anew,
 * so each saved account is asked GitHub once for a while instead of on every visit to the page.
 */
const SCOPES_FRESH_MS = 10 * 60_000;
const scopesSeen = new Map<string, { scopes: string[]; at: number }>();

export default class GithubAccountService{

    async upsertFromGithub(userId: number, profile: GithubUserProfile, accessToken: string): Promise<GithubAccount>{
        const values = {
            githubId: String(profile.id),
            username: profile.login,
            avatarUrl: profile.avatar_url,
            accessToken: secretCipher.encrypt(accessToken)
        };

        const existing = await GithubAccount.findOneBy({ userId });
        const account = existing === null
            ? await GithubAccount.create({ userId, ...values }).save()
            : await Object.assign(existing, values).save();

        eventBus.emit('github.connected', { userId, username: account.username });
        return account;
    }

    async present(account: GithubAccount): Promise<GithubAccountPayload>{
        const clientId = config.github.clientId;
        return {
            ...(account.toJSON() as object),
            organizationAccessUrl: clientId ? `https://github.com/settings/connections/applications/${clientId}` : null,
            scopes: await this.scopesOf(account)
        } as GithubAccountPayload;
    }

    async scopesOf(account: GithubAccount): Promise<string[]>{
        const key = `${account.id}:${account.updatedAt.getTime()}`;
        const seen = scopesSeen.get(key);
        if(seen && Date.now() - seen.at < SCOPES_FRESH_MS) return seen.scopes;

        try{
            const { headers } = await this.createClient(account).request('GET /user');
            const scopes = String(headers['x-oauth-scopes'] ?? '').split(',').map((scope) => scope.trim()).filter((scope) => scope !== '');
            scopesSeen.set(key, { scopes, at: Date.now() });
            return scopes;
        }catch{
            return [];
        }
    }

    getForUser(userId: number): Promise<GithubAccount | null>{
        return GithubAccount.findOneBy({ userId });
    }

    async requireForUser(userId: number): Promise<GithubAccount>{
        const account = await this.getForUser(userId);
        if(account === null) throw GithubErrors.NotConnected();
        return account;
    }

    async removeForUser(userId: number): Promise<void>{
        const account = await this.getForUser(userId);
        if(account === null) throw GithubErrors.AccountNotFound();
        await account.remove();
        eventBus.emit('github.disconnected', { userId });
    }

    createClient(account: GithubAccount): Octokit{
        return new Octokit({ auth: secretCipher.decrypt(account.accessToken) });
    }

    async fetchProfile(accessToken: string): Promise<GithubUserProfile>{
        try{
            const { data } = await new Octokit({ auth: accessToken }).rest.users.getAuthenticated();
            return { id: data.id, login: data.login, avatar_url: data.avatar_url, name: data.name ?? null };
        }catch{
            throw GithubErrors.ExchangeFailed();
        }
    }
}
