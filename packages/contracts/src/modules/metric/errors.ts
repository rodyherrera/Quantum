import { defineErrors, type ErrorCode } from '@pollium/readable-contracts/errors';

export const MetricErrors = defineErrors({
    domain: 'Metric',
    causes: {
        NotFound: 404
    }
});

export type MetricErrorCode = ErrorCode<typeof MetricErrors>;
