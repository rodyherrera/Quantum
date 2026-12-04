import { useEffect, useRef } from 'react';
import { useChannel } from '@pollium/readable-react/live/useChannel';
import { mountTerminal } from '@/shared/components/terminal/mount';
import TerminalFrame from '@/shared/components/terminal/TerminalFrame';
import type { Terminal } from '@xterm/xterm';
import type { ReactNode } from 'react';
import type { Gateway } from '@pollium/readable-contracts/gateway';
import type { ChannelStatus } from '@pollium/readable-react/live/SocketChannel';
import type { RuntimeLogServerFrames } from '@quantum/contracts/modules/repository/logs';

const SCROLLBACK = 5_000;

const CONNECTION_LABEL: Partial<Record<ChannelStatus, string>> = {
    connecting: 'Attaching…',
    reconnecting: 'Connection lost — reattaching…'
};

/* A template's logs pick one of its services, a repository's take nothing: both join with a plain object. */
type LogsGateway = Gateway<RuntimeLogServerFrames, { 'logs.subscribe': Record<string, unknown> }>;

interface LogsTerminalProps{
    gateway: Pick<Gateway, 'channel'>;
    subscribePayload?: Record<string, unknown>;
    title?: string;
    description: string;
    actions?: ReactNode;
}

const LogsTerminal = ({ gateway, subscribePayload = {}, title = 'Logs', description, actions }: LogsTerminalProps) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const terminalRef = useRef<Terminal | null>(null);

    const channel = useChannel(gateway as LogsGateway, {
        'logs.line': ({ line }) => terminalRef.current?.writeln(line)
    }, { join: ['logs.subscribe', subscribePayload] });

    // A socket that opens again subscribes again, and the container sends its tail again.
    useEffect(() => {
        if(channel.status === 'open') terminalRef.current?.clear();
    }, [channel.status]);

    useEffect(() => {
        if(!containerRef.current) return;

        const { term, unmount } = mountTerminal(containerRef.current, {
            convertEol: true,
            disableStdin: true,
            cursorBlink: false,
            cursorStyle: 'bar',
            scrollback: SCROLLBACK
        });
        terminalRef.current = term;

        return () => {
            terminalRef.current = null;
            unmount();
        };
    }, []);

    return (
        <TerminalFrame
            title={title}
            description={description}
            connection={channel.status === 'open' ? undefined : CONNECTION_LABEL[channel.status]}
            actions={actions}
            error={channel.lastError ?? null}
            onDismissError={channel.clearError}
            containerRef={containerRef}
        />
    );
};

export default LogsTerminal;
