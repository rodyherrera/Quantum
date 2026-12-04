import { logger } from '@pollium/readable/app/logger';
import JobRunner from './JobRunner';
import { buildHandlerMap } from './HandlerRegistry';
import OrchestratorService from './OrchestratorService';
import { backfillContainerProjects } from './containerProjects';
import { config } from '@/shared/config';
import { scheduleCatalogueSync } from '@/modules/template/services/catalogue/syncCatalogue';

let runner: JobRunner | null = null;
const timers: NodeJS.Timeout[] = [];

const enabled = (): boolean =>
    process.env.ORCHESTRATOR_ENABLED !== 'false' && config.nodeEnv !== 'test';

const interval = (key: string, fallback: number): number =>
    Number(process.env[key]) || fallback;

const schedule = (ms: number, enqueue: () => Promise<unknown>, label: string): void => {
    timers.push(setInterval(() => {
        enqueue().catch((error) => logger.error(`${label} enqueue failed`, error, { scope: 'orchestrator' }));
    }, ms));
};

export const startOrchestrator = (): void => {
    if(runner || !enabled()) return;

    const orchestrator = new OrchestratorService();
    runner = new JobRunner(buildHandlerMap());
    runner.start();

    backfillContainerProjects()
        .then((updated) => { if(updated > 0) logger.info(`container projects backfilled: ${updated} rows`, { scope: 'orchestrator' }); })
        .catch((error) => logger.error('container project backfill failed', error, { scope: 'orchestrator' }));

    orchestrator.reconcile().catch((error) => logger.error('initial reconcile enqueue failed', error, { scope: 'orchestrator' }));

    schedule(interval('RECONCILE_INTERVAL_MS', 300000), () => orchestrator.reconcile(), 'reconcile');
    if(process.env.METRICS_ENABLED !== 'false'){
        schedule(interval('METRICS_INTERVAL_MS', 20000), () => orchestrator.metricsSample(), 'metrics');
    }
    if(process.env.CATALOGUE_SYNC_ENABLED !== 'false'){
        scheduleCatalogueSync(timers, interval('CATALOGUE_SYNC_INTERVAL_MS', 24 * 60 * 60 * 1000));
    }

    logger.info('orchestrator started', { scope: 'orchestrator' });
};

export const stopOrchestrator = (): void => {
    runner?.stop();
    runner = null;
    for(const timer of timers) clearTimeout(timer);
    timers.length = 0;
};
