import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useApp } from '@tests/harness';
import { seed } from '@tests/Seed';
import { allocateHostPort } from '@/modules/deployment/orchestrator/PortAllocator';
import { getDockerHost } from '@/modules/deployment/orchestrator/DockerHost';
import PortBinding from '@/modules/docker/models/PortBinding';
import { PortBindingProtocol } from '@quantum/contracts/modules/docker/domain';

useApp();

const listContainers = vi.fn();

beforeEach(() => {
    listContainers.mockReset().mockResolvedValue([]);
    vi.spyOn(getDockerHost(), 'listContainers').mockImplementation(listContainers as never);
});

const binding = async (externalPort: number) => {
    const { user, org } = await seed.orgContext();
    return PortBinding.create({
        containerId: externalPort,
        userId: user.id,
        organizationId: org.id,
        internalPort: 3000,
        externalPort,
        protocol: PortBindingProtocol.Tcp
    }).save();
};

describe('allocateHostPort', () => {
    it('starts at the bottom of the range when nothing is taken', async () => {
        await expect(allocateHostPort()).resolves.toBe(20_000);
    });

    it('skips a port this platform already handed out', async () => {
        await binding(20_000);

        await expect(allocateHostPort()).resolves.toBe(20_001);
    });

    it('skips a port another container on the host is publishing', async () => {
        listContainers.mockResolvedValue([{ Ports: [{ PublicPort: 20_000 }, { PublicPort: 20_001 }] }]);

        await expect(allocateHostPort()).resolves.toBe(20_002);
    });

    it('still allocates when Docker cannot be reached', async () => {
        listContainers.mockRejectedValue(new Error('daemon unreachable'));
        await binding(20_000);

        await expect(allocateHostPort()).resolves.toBe(20_001);
    });

    it('hands two deploys running at once two different ports', async () => {
        const [first, second] = await Promise.all([allocateHostPort(), allocateHostPort()]);

        expect(first).not.toBe(second);
    });
});
