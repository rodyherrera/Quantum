import type { BaseEntity } from '../../shared/base';

export enum ContainerStatus{
    Created = 'created',
    Running = 'running',
    Stopped = 'stopped',
    Reloading = 'reloading',
    Restarting = 'restarting',
    Building = 'building',
    Error = 'error'
}

export enum ContainerDesiredState{
    Running = 'running',
    Stopped = 'stopped'
}

export enum ContainerOperation{
    Start = 'start',
    Stop = 'stop',
    Restart = 'restart'
}

export enum PortBindingProtocol{
    Tcp = 'tcp',
    Udp = 'udp'
}

export enum NetworkDriver{
    Bridge = 'bridge',
    Overlay = 'overlay',
    None = 'none'
}

export interface DockerContainerVolume{
    containerPath: string;
    mode: 'rw' | 'ro';
    source?: string;
}

export interface ContainerAddress{
    ip: string | null;
    hostname: string;
}

export interface PortBinding extends BaseEntity{
    containerId: number;
    userId: number;
    organizationId: number;
    internalPort: number;
    externalPort: number;
    protocol: PortBindingProtocol;
}

export type UsageAppKind = 'repository' | 'install' | 'database' | 'codespace';

/* The app a usage row adds up: every container of a stack counts as its one app. */
export interface UsageApp{
    kind: UsageAppKind;
    appId: number;
    name: string;
}

export interface NetworkUsageStat extends UsageApp{
    incoming: number;
    outgoing: number;
}

export interface ResourceUsageStat extends UsageApp{
    avgCpu: number;
    avgMem: number;
    maxMem: number;
}
