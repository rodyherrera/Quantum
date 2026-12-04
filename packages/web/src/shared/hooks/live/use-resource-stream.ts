import { useEffect, useRef } from 'react';
import { useChannel } from '@pollium/readable-react/live/useChannel';
import { invalidate } from '@pollium/readable-react/query/useMutation';
import { recheckGuards } from '@pollium/readable-react/pages/guards';
import { resourceGateway } from '@quantum/contracts/modules/resource/gateway';
import { codespaceRoutes } from '@quantum/contracts/modules/codespace/routes';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import { deploymentRoutes } from '@quantum/contracts/modules/deployment/routes';
import { dockerRoutes } from '@quantum/contracts/modules/docker/routes';
import { metricRoutes } from '@quantum/contracts/modules/metric/routes';
import { organizationRoutes } from '@quantum/contracts/modules/organization/routes';
import { projectRoutes } from '@quantum/contracts/modules/project/routes';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { templateInstallRoutes, templateRoutes } from '@quantum/contracts/modules/template/routes';
import type { Endpoint } from '@pollium/readable-contracts/routing';
import type { ResourceChangedFrame } from '@quantum/contracts/modules/resource/gateway';

type Resource = Pick<Endpoint, 'path'>;

const repositories: Resource[] = [repositoryRoutes.mine, repositoryRoutes.get];
const installs: Resource[] = [templateInstallRoutes.listByProject, templateInstallRoutes.get];
const codespaces: Resource[] = [codespaceRoutes.listByProject, codespaceRoutes.forRepository, codespaceRoutes.forInstall];

/* The reads each changed entity can move. Only the queries on screen ask again; the rest when next read. */
const READS_BY_ENTITY: Readonly<Record<string, readonly Resource[]>> = {
    Codespace: codespaces,
    Database: [databaseRoutes.listByProject],
    Deployment: [deploymentRoutes.listByRepository, ...repositories],
    DockerContainer: [...repositories, ...installs, ...codespaces, databaseRoutes.listByProject, metricRoutes.containers],
    DockerImage: [dockerRoutes.resourceUsage],
    DockerNetwork: [dockerRoutes.networkUsage],
    Job: [deploymentRoutes.listByRepository],
    OrganizationMembership: [organizationRoutes.list, organizationRoutes.members],
    PortBinding: [...repositories, ...installs],
    Project: [projectRoutes.listByOrganization],
    Repository: repositories,
    Template: [templateRoutes.list],
    TemplateInstall: installs
};

const COALESCE_MS = 1_000;

export const useResourceStream = (): void => {
    const pending = useRef(new Set<string>());
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    const flush = () => {
        timer.current = undefined;
        const entities = [...pending.current];
        pending.current.clear();

        const reads = new Set(entities.flatMap((entity) => READS_BY_ENTITY[entity] ?? []));
        if(reads.size > 0) void invalidate(...reads);
        // A membership that changed may be the user's own, which decides where the guards send them.
        if(entities.includes('OrganizationMembership')) recheckGuards();
    };

    const onChanged = ({ entity }: ResourceChangedFrame) => {
        if(READS_BY_ENTITY[entity] === undefined) return;

        pending.current.add(entity);
        if(timer.current === undefined) timer.current = setTimeout(flush, COALESCE_MS);
    };

    useEffect(() => () => {
        if(timer.current !== undefined) clearTimeout(timer.current);
    }, []);

    useChannel(resourceGateway, { 'resource.changed': onChanged }, { join: ['subscribe', {}] });
};
