import type { OrganizationDeletedPayload } from '../domain/events';

declare global{
    interface EventMap{
        'organization.deleted': OrganizationDeletedPayload;
    }
}
