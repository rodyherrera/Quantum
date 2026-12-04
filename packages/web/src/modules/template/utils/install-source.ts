import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

/* Where a stack came from: its repository, a pasted compose file, or a template of the catalogue. */
export const installSourceLabel = (install: TemplateInstall): string => {
    if(install.source !== null) return `${install.source.owner}/${install.source.repo}`;
    return install.compose === null ? 'Template' : 'Docker Compose';
};
