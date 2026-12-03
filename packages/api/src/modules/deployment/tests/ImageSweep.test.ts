import { describe, expect, it, vi } from 'vitest';
import ImageSweep from '@/modules/deployment/orchestrator/build/ImageSweep';
import BuildsInFlight from '@/modules/deployment/orchestrator/build/BuildsInFlight';
import type Dockerode from 'dockerode';

const fakeDocker = (tags: string[][], inUse: string[] = []) => {
    const removed: string[] = [];
    const listImages = vi.fn(async () => tags.map((RepoTags) => ({ RepoTags })));
    const pruneImages = vi.fn(async () => ({ ImagesDeleted: [{ Deleted: 'sha256:a' }, { Deleted: 'sha256:b' }] }));
    const docker = {
        listImages,
        pruneImages,
        getImage: (tag: string) => ({
            remove: async () => {
                if(inUse.includes(tag)) throw Object.assign(new Error('conflict: image is being used'), { statusCode: 409 });
                removed.push(tag);
            }
        })
    } as unknown as Dockerode;
    return { docker, removed, listImages, pruneImages };
};

describe('image sweep', () => {
    it('removes every old image of the release and keeps the ones it runs', async () => {
        const { docker, removed, listImages } = fakeDocker([
            ['quantum-stack-3-api:new'],
            ['quantum-stack-3-api:old'],
            ['quantum-stack-3-web:new', 'quantum-stack-3-web:older'],
            ['quantum-stack-3-tower:gone']
        ]);

        const count = await new ImageSweep(docker).sweep('quantum-stack-3-*', ['quantum-stack-3-api:new', 'quantum-stack-3-web:new']);

        expect(listImages).toHaveBeenCalledWith({ filters: { reference: ['quantum-stack-3-*'] } });
        expect(removed).toEqual(['quantum-stack-3-api:old', 'quantum-stack-3-web:older', 'quantum-stack-3-tower:gone']);
        expect(count).toBe(3);
    });

    it('skips an image a container still runs and prunes the untagged stage images', async () => {
        const { docker, removed, pruneImages } = fakeDocker([['quantum-local/7:40'], ['quantum-local/7:41']], ['quantum-local/7:40']);

        const count = await new ImageSweep(docker).sweep('quantum-local/7', []);

        expect(removed).toEqual(['quantum-local/7:41']);
        expect(count).toBe(1);
        expect(pruneImages).toHaveBeenCalledWith({ filters: { dangling: ['true'] } });
    });

    it('leaves the untagged layers alone while a build is still running', async () => {
        const { docker, pruneImages } = fakeDocker([['quantum-local/7:40']]);

        await BuildsInFlight.during(() => new ImageSweep(docker).sweep('quantum-local/7:*', []));

        expect(pruneImages).not.toHaveBeenCalled();
    });
});
