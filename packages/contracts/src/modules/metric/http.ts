export interface MetricQuery{
    limit?: number;
    minutes?: number;
}

export interface MetricSeriesQuery{
    /**
     * @type uint
     * @minimum 1
     * @maximum 1440
     */
    minutes?: number;

    /**
     * @type uint
     * @minimum 1
     * @maximum 120
     */
    points?: number;
}
