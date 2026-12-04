import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const MetricErrors = defineErrors({
    domain: 'Metric',
    causes: {
        NotFound: 404,
        Forbidden: 403
    }
});

export type MetricErrorCode = ErrorCode<typeof MetricErrors>;
