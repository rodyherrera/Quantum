import { useEffect, useState } from 'react';
import { Button } from '@heroui/react';
import CodespaceAccessDialog from '@/modules/codespace/components/CodespaceAccessDialog';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { codespaceRoutes } from '@quantum/contracts/modules/codespace/routes';
import { isCodespaceTransient } from '@/modules/codespace/utils/status';
import { codespaceCopy as copy } from '@/modules/codespace/utils/error-messages';
import { isNotFound } from '@/shared/utils/errors';
import { CodespaceStatus } from '@quantum/contracts/modules/codespace/domain';
import type { Codespace } from '@quantum/contracts/modules/codespace/domain';

export type WorkspaceTarget =
    | { kind: 'repository'; id: number }
    | { kind: 'install'; id: number };

const ENDPOINTS = {
    repository: { lookup: codespaceRoutes.forRepository, open: codespaceRoutes.openForRepository },
    install: { lookup: codespaceRoutes.forInstall, open: codespaceRoutes.openForInstall }
} as const;

const pathOf = ({ kind, id }: WorkspaceTarget) => (kind === 'repository' ? { repositoryId: id } : { installId: id });

const labelFor = (codespace: Codespace | null): string => {
    if(codespace === null) return 'Open in VS Code';
    if(isCodespaceTransient(codespace.status)) return 'Preparing VS Code';
    if(codespace.status === CodespaceStatus.Running) return 'Access VS Code';
    return 'Open in VS Code';
};

interface WorkspaceButtonProps{
    target: WorkspaceTarget;
    /* For a page bar: a small button, and an error that floats under it instead of pushing the bar open. */
    compact?: boolean;
}

const WorkspaceButton = ({ target, compact = false }: WorkspaceButtonProps) => {
    const { lookup, open } = ENDPOINTS[target.kind];
    const path = pathOf(target);
    // A workspace that is still starting is asked about until it settles; nothing else tells when it does.
    const workspace = useQuery(lookup, { path }, {
        pollMs: (data) => data !== null && isCodespaceTransient(data.status) ? 3000 : false
    });
    const [awaiting, setAwaiting] = useState(false);
    const [showAccess, setShowAccess] = useState(false);

    const launch = useMutation(open, { path, onSuccess: () => setAwaiting(true) });
    const stop = useMutation(codespaceRoutes.stop, { invalidates: [lookup], onSuccess: () => setShowAccess(false) });

    const codespace = workspace.error !== undefined && isNotFound(workspace.error) ? null : workspace.data;
    const running = codespace?.status === CodespaceStatus.Running;

    useEffect(() => {
        if(!awaiting || !running) return;
        setAwaiting(false);
        setShowAccess(true);
    }, [awaiting, running]);

    const busy = launch.loading || (codespace !== null && isCodespaceTransient(codespace.status));
    const error = launch.error ?? stop.error ?? (workspace.error !== undefined && !isNotFound(workspace.error) ? workspace.error : undefined);

    return (
        <div className={compact ? 'relative' : 'flex flex-col items-end gap-1.5'}>
            <Button
                size={compact ? 'sm' : undefined}
                variant='secondary'
                isPending={busy}
                isDisabled={workspace.loading && workspace.data === null}
                onPress={() => { if(running) setShowAccess(true); else void launch.run().catch(() => undefined); }}
            >
                {labelFor(codespace)}
            </Button>

            {error !== undefined && (
                <span
                    role='alert'
                    className={compact
                        ? 'absolute right-0 top-full z-30 mt-1.5 w-64 rounded-md border border-border bg-overlay px-2.5 py-1.5 text-xs text-danger shadow-[var(--overlay-shadow)]'
                        : 'max-w-xs text-right text-xs text-danger'}
                >
                    {copy(error)}
                </span>
            )}

            <CodespaceAccessDialog
                codespace={showAccess && running ? codespace : null}
                onClose={() => setShowAccess(false)}
                onStop={codespace === null ? undefined : () => { void stop.run({ path: { id: codespace.id } }).catch(() => undefined); }}
                isStopping={stop.loading}
            />
        </div>
    );
};

export default WorkspaceButton;
