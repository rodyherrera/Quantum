import { useEffect, useRef } from 'react';
import { useChannel } from '@pollium/readable-react/live/useChannel';
import { mountTerminal } from '@/shared/components/terminal/mount';
import TerminalFrame from '@/shared/components/terminal/TerminalFrame';
import type { Terminal } from '@xterm/xterm';
import type { ReactNode } from 'react';
import type { Gateway } from '@pollium/readable-contracts/gateway';
import type { ChannelStatus } from '@pollium/readable-react/live/SocketChannel';
import type { TerminalMessages, TerminalServerFrames } from '@quantum/contracts/modules/repository/gateway';

const CONNECTION_LABEL: Partial<Record<ChannelStatus, string>> = {
    connecting: 'Connecting to shell…',
    reconnecting: 'Connection lost — reconnecting…'
};

const exitBanner = (code: number): string => `\r\n\x1b[31mProcess exited with code ${code}\x1b[0m\r\n`;

/* A template's shell picks one of its services, a repository's takes nothing: both join with a plain object. */
type ShellGateway = Gateway<TerminalServerFrames, Omit<TerminalMessages, 'terminal.join'> & { 'terminal.join': Record<string, unknown> }>;

interface ShellTerminalProps{
    gateway: Pick<Gateway, 'channel'>;
    joinPayload?: Record<string, unknown>;
    title?: string;
    description?: string;
    flush?: boolean;
    actions?: ReactNode;
}

const ShellTerminal = ({ gateway, joinPayload = {}, title = 'Shell', description, actions, flush = false }: ShellTerminalProps) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const terminalRef = useRef<Terminal | null>(null);
    const joinedRef = useRef(false);

    const channel = useChannel(gateway as ShellGateway, {
        'terminal.join': () => {
            joinedRef.current = true;
            const term = terminalRef.current;
            if(term) send('terminal.resize', { cols: term.cols, rows: term.rows });
        },
        'terminal.output': (data) => terminalRef.current?.write(data),
        'terminal.exit': ({ code }) => {
            const term = terminalRef.current;
            if(!term) return;
            term.options.disableStdin = true;
            term.write(exitBanner(code));
        }
    }, { join: ['terminal.join', joinPayload] });

    const { status, send } = channel;

    useEffect(() => {
        if(status !== 'open') joinedRef.current = false;
    }, [status]);

    useEffect(() => {
        if(!containerRef.current) return;

        const { term, unmount } = mountTerminal(containerRef.current, { cursorBlink: true, convertEol: true });
        terminalRef.current = term;

        const offData = term.onData((input) => {
            if(joinedRef.current) send('terminal.input', { input });
        });

        const offResize = term.onResize(({ cols, rows }) => {
            if(joinedRef.current) send('terminal.resize', { cols, rows });
        });

        return () => {
            offData.dispose();
            offResize.dispose();
            terminalRef.current = null;
            unmount();
        };
    }, [send]);

    return (
        <TerminalFrame
            title={flush ? undefined : title}
            description={description}
            flush={flush}
            connection={status === 'open' ? undefined : CONNECTION_LABEL[status]}
            actions={actions}
            error={channel.lastError ?? null}
            onDismissError={channel.clearError}
            containerRef={containerRef}
        />
    );
};

export default ShellTerminal;
