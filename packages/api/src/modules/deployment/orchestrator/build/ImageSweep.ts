import type Dockerode from 'dockerode';
import { failureMessage } from '../failureMessage';
import { logger } from '@/shared/utils/Logger';
import BuildsInFlight from './BuildsInFlight';

const IN_USE = 409;
const GONE = 404;

/*
 * Every build tags a new image and nothing used to remove the one before, so the disk filled with
 * hundreds of old releases. A sweep removes the images a release left behind: the tags matching
 * `reference` that are not in `keep`, and the untagged stage images a multi-stage build leaves.
 * An image a container still runs is skipped; Docker refuses to remove it.
 */
export default class ImageSweep{
    constructor(private docker: Dockerode){}

    async sweep(reference: string, keep: Iterable<string>): Promise<number>{
        const kept = new Set(keep);
        const images = await this.docker.listImages({ filters: { reference: [reference] } });
        const stale = images.flatMap((image) => image.RepoTags ?? []).filter((tag) => !kept.has(tag));

        let removed = 0;
        for(const tag of stale){
            if(await this.#remove(tag)) removed += 1;
        }

        const pruned = await this.#prune();
        logger.info(`swept ${removed} old images of ${reference} and ${pruned} untagged layers`, { scope: 'orchestrator.build.sweep' });

        return removed;
    }

    async #prune(): Promise<number>{
        if(!BuildsInFlight.idle()) return 0;
        const { ImagesDeleted } = await this.docker.pruneImages({ filters: { dangling: ['true'] } });
        return ImagesDeleted?.length ?? 0;
    }

    async #remove(tag: string): Promise<boolean>{
        try{
            await this.docker.getImage(tag).remove();
            return true;
        }catch(error){
            const status = (error as { statusCode?: number }).statusCode;
            if(status !== IN_USE && status !== GONE) logger.warn(`could not remove ${tag} — ${failureMessage(error)}`, { scope: 'orchestrator.build.sweep' });
            return false;
        }
    }
}
