import { eventBus } from '@pollium/readable/events/EventBus';
import { RepositoryErrors } from '@quantum/contracts/modules/repository/errors';
import { config } from '@/shared/config';
import { isSignedWith, type GithubDelivery } from '@/modules/github/services/githubDelivery';
import Repository from '../models/Repository';
import type { WebhookOutcome } from '@quantum/contracts/modules/repository/domain';

interface PushEvent{
    ref?: string;
    after?: string;
    head_commit?: { id?: string };
}

export interface WebhookDecision{
    status: 200 | 202;
    outcome: WebhookOutcome;
}

const isPushEvent = (payload: unknown): payload is PushEvent =>
    typeof payload === 'object' && payload !== null && 'pusher' in payload;

export default class WebhookService{
    async handle(
        repositoryId: number,
        signature: string | undefined,
        { raw, payload }: GithubDelivery
    ): Promise<WebhookDecision>{
        if(!isSignedWith(config.jwtSecret, signature, raw)) throw RepositoryErrors.InvalidSignature();
        if(!isPushEvent(payload)) return { status: 200, outcome: { ok: true } };

        const repository = await Repository.findOneBy({ id: repositoryId });
        if(!repository) throw RepositoryErrors.NotFound();

        const pushedRef = payload.ref ?? '';
        if(pushedRef !== '' && pushedRef !== `refs/heads/${repository.branch}`){
            return { status: 200, outcome: { skipped: true, reason: 'branch-mismatch' } };
        }

        eventBus.emit('deployment.requested', {
            repositoryId: repository.id,
            reason: 'push',
            commit: payload.after || payload.head_commit?.id || null,
            userId: repository.userId
        });
        return { status: 202, outcome: { skipped: false } };
    }
}
