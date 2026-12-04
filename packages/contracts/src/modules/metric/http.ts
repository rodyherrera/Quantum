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

export interface StackSeriesQuery extends MetricSeriesQuery{
    /**
     * One service of the stack on its own, instead of all of them added up.
     *
     * @minLength 1
     * @maxLength 128
     */
    service?: string;
}
