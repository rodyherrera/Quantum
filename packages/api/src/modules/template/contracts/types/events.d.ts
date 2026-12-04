import type { TemplateInstalledPayload, TemplateUninstalledPayload } from '../domain/events';

declare global{
    interface EventMap{
        'template.installed': TemplateInstalledPayload;
        'template.uninstalled': TemplateUninstalledPayload;
    }
}
