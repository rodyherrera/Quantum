import BaseController, { Route, Status } from '@pollium/readable/http/Controller';
import { Body, OrdinalParam } from '@pollium/readable/http/params';
import { Middleware } from '@pollium/readable/http/middleware';
import { TenantGuard } from '../middlewares/TenantGuard';
import { RequirePermission } from '../middlewares/RequirePermission';
import MembershipService from '../services/MembershipService';
import { organizationRoutes } from '@quantum/contracts/modules/organization/routes';
import type { InviteMemberInput, UpdateMemberInput } from '@quantum/contracts/modules/organization/http';

@Middleware(TenantGuard())
export default class MembershipController extends BaseController{
    #service = new MembershipService();

    @Route(organizationRoutes.members)
    list(@OrdinalParam('orgId') orgId: number){
        return this.#service.listMembers(orgId);
    }

    @Route(organizationRoutes.invite)
    @Status(201)
    @Middleware(RequirePermission('member:manage'))
    invite(@OrdinalParam('orgId') orgId: number, @Body() body: InviteMemberInput){
        return this.#service.invite(orgId, body);
    }

    @Route(organizationRoutes.updateMember)
    @Middleware(RequirePermission('member:manage'))
    updateMember(
        @OrdinalParam('orgId') orgId: number,
        @OrdinalParam('id') id: number,
        @Body() body: UpdateMemberInput
    ){
        return this.#service.updateRole(orgId, id, body);
    }

    @Route(organizationRoutes.removeMember)
    @Middleware(RequirePermission('member:manage'))
    async removeMember(@OrdinalParam('orgId') orgId: number, @OrdinalParam('id') id: number){
        await this.#service.remove(orgId, id);
    }
}
