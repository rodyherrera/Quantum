import { eventBus } from '@pollium/readable/events/EventBus';
import { ProjectErrors } from '@quantum/contracts/modules/project/errors';
import { v4 } from 'uuid';
import slugify from 'slugify';
import { saveOrConflict } from '@/shared/models/saveOrConflict';
import { assertOrg } from '@/shared/tenancy';
import Project from '../models/Project';
import type { Tenant } from '@/modules/organization/contracts/types/fastify';
import type { CreateProjectInput, UpdateProjectInput } from '@quantum/contracts/modules/project/http';

const DEFAULT_PROJECT_NAME = 'Default Project';

export default class ProjectService{
    async listForOrg(tenant: Tenant, orgId: number): Promise<Project[]>{
        assertOrg(tenant, orgId, ProjectErrors.Forbidden);
        const projects = await Project.find({ where: { organizationId: orgId }, order: { id: 'ASC' } });
        if(projects.length > 0) return projects;
        return [await this.#restoreDefault(orgId)];
    }

    async #restoreDefault(orgId: number): Promise<Project>{
        const project = await Project.create({
            name: DEFAULT_PROJECT_NAME,
            slug: this.#slug(DEFAULT_PROJECT_NAME),
            organizationId: orgId,
            isDefault: true
        }).save();

        await Promise.all(['repository', 'database'].map((table) => Project.query(
            `UPDATE "${table}" SET "projectId" = $1 WHERE "organizationId" = $2 AND "projectId" NOT IN (SELECT id FROM project)`,
            [project.id, orgId]
        )));
        return project;
    }

    create(tenant: Tenant, orgId: number, input: CreateProjectInput): Promise<Project>{
        assertOrg(tenant, orgId, ProjectErrors.Forbidden);
        return saveOrConflict(Project.create({
            name: input.name,
            slug: this.#slug(input.name),
            organizationId: orgId
        }).save(), ProjectErrors.SlugAlreadyTaken);
    }

    async getOwned(tenant: Tenant, projectId: number): Promise<Project>{
        const project = await Project.findOneBy({ id: projectId });
        if(!project) throw ProjectErrors.NotFound();
        assertOrg(tenant, project.organizationId, ProjectErrors.Forbidden);
        return project;
    }

    async update(tenant: Tenant, projectId: number, input: UpdateProjectInput): Promise<Project>{
        const project = await this.getOwned(tenant, projectId);
        if(input.name !== undefined) project.name = input.name;
        return project.save();
    }

    async remove(tenant: Tenant, projectId: number): Promise<void>{
        const project = await this.getOwned(tenant, projectId);
        await project.remove();

        eventBus.emit('project.deleted', {
            projectId: project.id,
            organizationId: project.organizationId
        });
    }

    #slug(name: string): string{
        return `${slugify(name, { lower: true, strict: true })}-${v4().slice(0, 4)}`;
    }
}
