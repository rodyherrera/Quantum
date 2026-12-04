/*
 * Runs `work` over every item with at most `limit` of them in flight, and answers the results in the
 * items' order. Docker and the host are the real bottleneck, so a fan-out over containers is bounded
 * rather than sent all at once.
 */
export const mapLimit = async <T, R>(items: readonly T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> => {
    const results: R[] = Array.from({ length: items.length });
    let next = 0;
    const lane = async () => {
        while(next < items.length){
            const index = next++;
            results[index] = await work(items[index]);
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
    return results;
};
