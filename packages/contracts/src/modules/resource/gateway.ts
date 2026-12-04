import { gateway } from '@pollium/readable-contracts/gateway';

export type ResourceAction = 'created' | 'updated' | 'removed';

export interface ResourceChangedFrame{
    entity: string;
    action: ResourceAction;
    organizationId: number;
}

export interface ResourceSubscribed{
    organizationIds: number[];
}

export type ResourceServerFrames = {
    'subscribe': ResourceSubscribed;
    'resource.changed': ResourceChangedFrame;
};

export type ResourceMessages = {
    'subscribe': Record<never, never>;
};

export const resourceGateway = gateway<ResourceServerFrames, ResourceMessages>('/resource/stream');
