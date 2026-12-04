import { copyFor } from '@pollium/readable-react/errors/copy';
import { MetricErrors } from '@quantum/contracts/modules/metric/errors';
import { repositoryCopy } from '@/modules/repository/utils/error-messages';
import { forbidden, notFound } from '@/shared/utils/error-messages';

export const metricCopy = copyFor(MetricErrors, {
    NotFound: notFound('metric sample'),
    Forbidden: forbidden('metric sample')
}).with(repositoryCopy);
