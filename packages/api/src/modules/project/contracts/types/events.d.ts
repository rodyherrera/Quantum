import type { ProjectDeletedPayload } from '../domain/events';

declare global{
    interface EventMap{
        'project.deleted': ProjectDeletedPayload;
    }
}
