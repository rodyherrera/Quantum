import { Button } from '@heroui/react';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import InlineError from '@/shared/components/InlineError';
import WorkspaceButton from '@/modules/codespace/components/WorkspaceButton';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { isInstallRunning, isInstallTransient } from '@/modules/template/utils/install-status';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';
import type { TemplateInstallOperation } from '@quantum/contracts/modules/template/http';

/* Open the code, restart or redeploy, start or stop. The stream brings the stack's new state back. */
const InstallActions = ({ install }: { install: TemplateInstall }) => {
    const listed = { path: { id: install.id }, invalidates: [templateInstallRoutes.listByProject] };
    const operate = useMutation(templateInstallRoutes.operate, listed);
    const redeploy = useMutation(templateInstallRoutes.redeploy, listed);

    const running = isInstallRunning(install.status);
    const busy = operate.loading || redeploy.loading || isInstallTransient(install.status);
    const error = operate.error ?? redeploy.error;

    const run = (operation: TemplateInstallOperation) => { void operate.run({ body: { operation } }).catch(() => undefined); };

    return (
        <>
            {error !== undefined && <InlineError className='hidden max-w-64 truncate lg:inline'>{copy(error)}</InlineError>}
            {/* On a phone the bar keeps the one action that changes the stack's state; the rest wait for a wider screen. */}
            <span className='contents max-sm:hidden'>
                <WorkspaceButton target={{ kind: 'install', id: install.id }} compact />
                <Button size='sm' variant='secondary' isDisabled={busy} onPress={() => run('restart')}>Restart</Button>
                <Button size='sm' variant='secondary' isDisabled={busy} isPending={redeploy.loading} onPress={() => { void redeploy.run().catch(() => undefined); }}>Redeploy</Button>
            </span>
            <Button size='sm' isDisabled={busy} onPress={() => run(running ? 'stop' : 'start')}>
                {running ? 'Stop' : 'Start'}
            </Button>
        </>
    );
};

export default InstallActions;
