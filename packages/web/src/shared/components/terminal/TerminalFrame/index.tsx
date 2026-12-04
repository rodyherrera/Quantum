import { Button, cn, Spinner } from '@heroui/react';
import type { ReactNode, Ref } from 'react';

interface TerminalFrameProps{
    title?: string;
    description?: string;
    connection?: string;
    actions?: ReactNode;
    error: string | null;
    onDismissError: () => void;
    containerRef: Ref<HTMLDivElement>;
    flush?: boolean;
}

/*
 * The chrome around an xterm: what it is, how the connection is doing, and the dark screen itself.
 * Flush, the screen fills the page edge to edge and the page bar says what it is; only a connection
 * that is not open yet, or an error, takes a line above it.
 */
const TerminalFrame = ({ title, description, connection, actions, error, onDismissError, containerRef, flush = false }: TerminalFrameProps) => {
    const heading = title !== undefined || description !== undefined;
    const status = connection !== undefined && (
        <span className={cn('flex items-center gap-2 text-xs', flush ? 'text-[#8c8d97]' : 'text-subtle')}>
            <Spinner size='sm' color='current' />
            {connection}
        </span>
    );

    return (
        <div className={cn('flex min-h-0 flex-1 flex-col', flush ? 'bg-terminal' : 'gap-3')}>
            {!flush && (heading || actions !== undefined || status) && (
                <div className='flex flex-wrap items-center justify-between gap-3'>
                    <div className='min-w-0'>
                        {title !== undefined && <h3 className='font-medium text-foreground'>{title}</h3>}
                        {description !== undefined && <p className='text-subtle'>{description}</p>}
                    </div>

                    <div className='flex flex-wrap items-center gap-2'>
                        {status}
                        {actions}
                    </div>
                </div>
            )}

            {flush && (status || actions !== undefined) && (
                <div className='flex shrink-0 items-center justify-between gap-3 border-b border-white/5 px-4 py-1.5'>
                    {status || <span />}
                    {actions}
                </div>
            )}

            {error !== null && (
                <div role='alert' className={cn('flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-danger', flush && 'm-3 mb-0')}>
                    <span className='flex items-center gap-2'>
                        {error}
                    </span>
                    <Button size='sm' variant='secondary' onPress={onDismissError}>Dismiss</Button>
                </div>
            )}

            <div className={cn('flex min-h-[24rem] flex-1 flex-col overflow-hidden bg-terminal', flush ? 'min-h-0' : 'rounded-lg border border-separator xl:min-h-0')}>
                <div ref={containerRef} className={cn('min-h-0 flex-1 overflow-hidden', flush ? 'px-4 py-3' : 'p-3')} />
            </div>
        </div>
    );
};

export default TerminalFrame;
