import { eventBus } from '@pollium/readable/events/EventBus';
import { describe, expect, it } from 'vitest';
import { useApp, flushEvents } from '@tests/harness';
import { request, expectError } from '@tests/request';
import { seed } from '@tests/Seed';
import { secretCipher } from '@/shared/services/SecretCipher';
import { codespaceRoutes } from '@quantum/contracts/modules/codespace/routes';
import { CodespaceStatus } from '@quantum/contracts/modules/codespace/domain';
import { OrganizationRole } from '@quantum/contracts/modules/organization/domain';
import Codespace from '../models/Codespace';
import type { CodespaceProvisionRequestedPayload } from '../contracts/domain/events';

const ctx = useApp();

const collect = <T>(event: keyof EventMap): T[] => {
    const received: T[] = [];
    eventBus.subscribe(event, (payload) => {
        received.push(payload as T);
    });
    return received;
};

const createCodespace = (userId: number, name = 'Dev Box') =>
    request(ctx.app, codespaceRoutes.create, { as: userId, body: { name } });

describe('codespace', () => {
    it('rejects unauthenticated requests', async () => {
        const res = await request(ctx.app, codespaceRoutes.list);

        expectError(res, 401, 'Auth::Unauthorized');
    });

    it('creates a pending codespace with defaults and requests provisioning', async () => {
        const { user, org } = await seed.orgContext();
        const events = collect<CodespaceProvisionRequestedPayload>('codespace.provisionRequested');

        const res = await createCodespace(user.id);

        expect(res.status).toBe(201);
        expect(res.data()).toMatchObject({
            name: 'Dev Box',
            organizationId: org.id,
            userId: user.id,
            status: CodespaceStatus.Pending,
            cpuCores: 1,
            memoryMb: 2048,
            diskGb: 10,
            nodeId: 'local'
        });
        expect(res.json<{ data: Record<string, unknown> }>().data.passwordEnc).toBeUndefined();

        await flushEvents();
        expect(events).toEqual([{ codespaceId: res.data().id, action: 'create', userId: user.id }]);
    });

    it('creates a codespace with custom resources', async () => {
        const { user } = await seed.orgContext();

        const res = await request(ctx.app, codespaceRoutes.create, {
            as: user.id,
            body: { name: 'Big Box', cpuCores: 4, memoryMb: 8192, diskGb: 50 }
        });

        expect(res.status).toBe(201);
        expect(res.data()).toMatchObject({ cpuCores: 4, memoryMb: 8192, diskGb: 50 });

        await flushEvents();
    });

    it('rejects an invalid create body', async () => {
        const { user } = await seed.orgContext();

        const missing = await request(ctx.app, codespaceRoutes.create, {
            as: user.id,
            body: { name: '' }
        });
        expectError(missing, 400, 'Request::ValidationFailed');

        const blank = await request(ctx.app, codespaceRoutes.create, {
            as: user.id,
            body: { name: '   ' }
        });
        expectError(blank, 400, 'Request::ValidationFailed');

        const oversized = await request(ctx.app, codespaceRoutes.create, {
            as: user.id,
            body: { name: 'Too Big', cpuCores: 9 }
        });
        expectError(oversized, 400, 'Request::ValidationFailed');
    });

    it('forbids create for a viewer but allows a member', async () => {
        const viewer = await seed.orgContext(OrganizationRole.Viewer);
        const denied = await createCodespace(viewer.user.id);
        expectError(denied, 403, 'Tenancy::InsufficientPermissions');

        const member = await seed.orgContext(OrganizationRole.Member);
        const allowed = await createCodespace(member.user.id);
        expect(allowed.status).toBe(201);

        await flushEvents();
    });

    it('lists the codespaces of the organization the request acts in', async () => {
        const { user, org } = await seed.orgContext();
        await createCodespace(user.id, 'first');
        await createCodespace(user.id, 'second');
        const elsewhere = await seed.org(user);
        await request(ctx.app, codespaceRoutes.create, {
            as: user.id,
            headers: { 'x-organization-id': String(elsewhere.id) },
            body: { name: 'elsewhere' }
        });

        const res = await request(ctx.app, codespaceRoutes.list, { as: user.id });

        expect(res.status).toBe(200);
        expect(res.data().map((codespace) => codespace.name)).toEqual(['first', 'second']);
        for(const codespace of res.data()){
            expect(codespace.organizationId).toBe(org.id);
        }

        await flushEvents();
    });

    it('answers 409 Reconfigure for a list in an organization the caller does not belong to', async () => {
        const owner = await seed.orgContext();
        const outsider = await seed.orgContext();

        const res = await request(ctx.app, codespaceRoutes.list, {
            as: outsider.user.id,
            headers: { 'x-organization-id': String(owner.org.id) }
        });

        expectError(res, 409, 'Tenancy::OrganizationReconfigure');
    });

    it('returns the decrypted access info of a provisioned codespace', async () => {
        const { user } = await seed.orgContext();
        const created = await createCodespace(user.id);
        await Codespace.update({ id: created.data().id }, {
            accessUrl: 'http://127.0.0.1:45678',
            passwordEnc: secretCipher.encrypt('s3cret-password')
        });

        const res = await request(ctx.app, codespaceRoutes.access, {
            as: user.id,
            params: { id: created.data().id }
        });

        expect(res.status).toBe(200);
        expect(res.data()).toEqual({ accessUrl: 'http://127.0.0.1:45678', password: 's3cret-password' });

        await flushEvents();
    });

    it('answers 500 when access is not provisioned yet', async () => {
        const { user } = await seed.orgContext();
        const created = await createCodespace(user.id);

        const res = await request(ctx.app, codespaceRoutes.access, {
            as: user.id,
            params: { id: created.data().id }
        });

        expectError(res, 500, 'Codespace::ProvisionFailed');

        await flushEvents();
    });

    it('forbids access for a viewer', async () => {
        const { user, org } = await seed.orgContext(OrganizationRole.Viewer);
        const codespace = await Codespace.create({
            name: 'Viewer Box',
            organizationId: org.id,
            userId: user.id,
            status: CodespaceStatus.Pending
        }).save();

        const res = await request(ctx.app, codespaceRoutes.access, {
            as: user.id,
            params: { id: codespace.id }
        });

        expectError(res, 403, 'Tenancy::InsufficientPermissions');
    });

    it('deletes a codespace and requests teardown', async () => {
        const { user } = await seed.orgContext();
        const created = await createCodespace(user.id);
        const events = collect<CodespaceProvisionRequestedPayload>('codespace.provisionRequested');

        const res = await request(ctx.app, codespaceRoutes.remove, {
            as: user.id,
            params: { id: created.data().id }
        });

        expect(res.status).toBe(204);
        expect(await Codespace.findOneBy({ id: created.data().id })).toBeNull();

        await flushEvents();
        expect(events).toEqual([{ codespaceId: created.data().id, action: 'delete', userId: user.id, containerId: null, networkId: null }]);
    });

    it('forbids delete for a viewer', async () => {
        const { user, org } = await seed.orgContext(OrganizationRole.Viewer);
        const codespace = await Codespace.create({
            name: 'Viewer Box',
            organizationId: org.id,
            userId: user.id,
            status: CodespaceStatus.Pending
        }).save();

        const res = await request(ctx.app, codespaceRoutes.remove, {
            as: user.id,
            params: { id: codespace.id }
        });

        expectError(res, 403, 'Tenancy::InsufficientPermissions');
    });
});
