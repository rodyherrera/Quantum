import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

/* The service a stack's logs and shell open on: its first app, or else whatever it runs. */
export const defaultService = (install: TemplateInstall): string | undefined =>
    install.services.find((service) => service.kind === 'app')?.name ?? install.services[0]?.name;
