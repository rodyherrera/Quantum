import { copyFor } from '@pollium/readable-react/errors/copy';
import { ProjectErrors } from '@quantum/contracts/modules/project/errors';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const projectCopy = copyFor(ProjectErrors, {
    NotFound: notFound('project'),
    Forbidden: forbidden('project'),
    SlugAlreadyTaken: 'A project with that identifier already exists.'
});
