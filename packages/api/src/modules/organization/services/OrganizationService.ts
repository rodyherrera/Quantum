import { eventBus } from '@pollium/readable/events/EventBus';
import { TenancyErrors } from '@quantum/contracts/modules/organization/errors';
import { In } from 'typeorm';
import { v4 } from 'uuid';
import slugify from 'slugify';
import User from '@/modules/user/models/User';
import Project from '@/modules/project/models/Project';
import { OrganizationRole } from '@quantum/contracts/modules/organization/domain';
import Organization from '../models/Organization';
import OrganizationMembership from '../models/OrganizationMembership';
import type { Tenant } from '../contracts/types/fastify';
import type { TenantContext } from '@quantum/contracts/modules/organization/domain';
import type { CreateOrganizationInput, UpdateOrganizationInput } from '@quantum/contracts/modules/organization/http';

const DEFAULT_PROJECT_NAME = 'Default Project';

export default class OrganizationService{
    async listForTenant(tenant: Tenant): Promise<Organization[]>{
        if(tenant.isPlatformAdmin) return Organization.find({ order: { id: 'ASC' } });
        if(tenant.organizationIds.length === 0) return [];
        return Organization.find({ where: { id: In(tenant.organizationIds) }, order: { id: 'ASC' } });
    }

    async create(ownerId: number, input: CreateOrganizationInput): Promise<Organization>{
        const organization = await Organization.create({
            name: input.name,
            slug: this.#slug(input.name),
            ownerId
        }).save();

        await Promise.all([
            OrganizationMembership.create({
                userId: ownerId,
                organizationId: organization.id,
                projectId: null,
                role: OrganizationRole.Owner
            }).save(),
            this.#assignDefaultOrganization(ownerId, organization.id),
            Project.create({
                name: DEFAULT_PROJECT_NAME,
                slug: this.#slug(DEFAULT_PROJECT_NAME),
                organizationId: organization.id,
                isDefault: true
            }).save()
        ]);



        return organization;
    }

    async get(orgId: number): Promise<Organization>{
        const organization = await Organization.findOneBy({ id: orgId });
        if(!organization) throw TenancyErrors.OrganizationNotFound();
        return organization;
    }

    async update(orgId: number, input: UpdateOrganizationInput): Promise<Organization>{
        const organization = await this.get(orgId);
        if(input.name !== undefined) organization.name = input.name;
        return organization.save();
    }

    async remove(orgId: number): Promise<void>{
        const organization = await this.get(orgId);
        await OrganizationMembership.delete({ organizationId: orgId });
        await organization.remove();

        eventBus.emit('organization.deleted', { organizationId: orgId });
    }

    async currentFor(tenant: Tenant): Promise<TenantContext>{
        if(tenant.organizationId === null) throw TenancyErrors.OrganizationNotFound();
        const organization = await this.get(tenant.organizationId);

        return {
            organization: {
                id: organization.id,
                name: organization.name,
                slug: organization.slug,
                isPersonal: organization.isPersonal,
                ownerId: organization.ownerId,
                createdAt: organization.createdAt.toISOString(),
                updatedAt: organization.updatedAt.toISOString()
            },
            role: tenant.role
        };
    }

    async #assignDefaultOrganization(userId: number, organizationId: number): Promise<void>{
        const user = await User.findOneBy({ id: userId });
        if(!user || user.defaultOrganizationId !== null) return;

        user.defaultOrganizationId = organizationId;
        await user.save();
    }

    #slug(name: string): string{
        return `${slugify(name, { lower: true, strict: true })}-${v4().slice(0, 4)}`;
    }
}
