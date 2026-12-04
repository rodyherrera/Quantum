import { logger } from '@pollium/readable/app/logger';
import { getDockerHost } from './DockerHost';
import PortBinding from '@/modules/docker/models/PortBinding';

const RANGE_START = 20_000;
const RANGE_END = 45_000;
const RESERVATION_MS = 15 * 60_000;

/*
 * A port handed out is not taken until its PortBinding is saved, which happens later in the job. Jobs
 * now run side by side, so each port handed out stays reserved here until it shows up as taken or its
 * reservation runs out, and two deploys never get the same port.
 */
const reserved = new Map<number, number>();

const isReserved = (port: number, now: number): boolean => {
    const until = reserved.get(port);
    if(until === undefined) return false;
    if(until > now) return true;
    reserved.delete(port);
    return false;
};

const takenPorts = async (): Promise<Set<number>> => {
    const taken = new Set<number>();

    for(const { externalPort } of await PortBinding.find({ select: { externalPort: true } })){
        taken.add(externalPort);
    }

    try{
        const containers = await getDockerHost().listContainers({ all: true });
        for(const container of containers){
            for(const port of container.Ports ?? []){
                if(port.PublicPort) taken.add(port.PublicPort);
            }
        }
    }catch(error){
        logger.warn(`port allocation could not read Docker's published ports — ${(error as Error).message}`,
            { scope: 'orchestrator.ports' });
    }

    return taken;
};

export const allocateHostPort = async (): Promise<number> => {
    const taken = await takenPorts();
    const now = Date.now();
    for(const port of taken) reserved.delete(port);

    for(let port = RANGE_START; port <= RANGE_END; port++){
        if(taken.has(port) || isReserved(port, now)) continue;
        reserved.set(port, now + RESERVATION_MS);
        return port;
    }

    throw new Error(`Docker::Ports::Exhausted::${RANGE_START}-${RANGE_END}`);
};
