import { useEffect, useRef } from 'react';
import { useChannel } from '@pollium/readable-react/live/useChannel';
import { mountTerminal } from '@/shared/components/terminal/mount';
import TerminalFrame from '@/shared/components/terminal/TerminalFrame';
import { highlightLine, lineMatches } from '@/shared/components/terminal/log-filter';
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
    description?: string;
    actions?: ReactNode;
    filter?: string;
    flush?: boolean;
}

/*
 * The output of a container as it lands. Every line is kept, up to the scrollback, so a filter can
 * show only the lines that hold it and bring the rest back when it is cleared.
 */
const LogsTerminal = ({ gateway, subscribePayload = {}, title = 'Logs', description, actions, filter = '', flush = false }: LogsTerminalProps) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const terminalRef = useRef<Terminal | null>(null);
    const linesRef = useRef<string[]>([]);
    const query = filter.trim().toLowerCase();
    const queryRef = useRef(query);
    queryRef.current = query;

    const write = (line: string) => {
        const current = queryRef.current;
        if(!lineMatches(line, current)) return;
        terminalRef.current?.writeln(current === '' ? line : highlightLine(line, current));
    };

    const channel = useChannel(gateway as LogsGateway, {
        'logs.line': ({ line }) => {
            const lines = linesRef.current;
            lines.push(line);
            if(lines.length > SCROLLBACK) lines.splice(0, lines.length - SCROLLBACK);
            write(line);
        }
    }, { join: ['logs.subscribe', subscribePayload] });

    // A socket that opens again subscribes again, and the container sends its tail again.
    useEffect(() => {
        if(channel.status !== 'open') return;
        linesRef.current = [];
        terminalRef.current?.clear();
    }, [channel.status]);

    // A new filter redraws the screen from the lines kept so far.
    useEffect(() => {
        const term = terminalRef.current;
        if(term === null) return;
        term.reset();
        for(const line of linesRef.current) write(line);
    }, [query]);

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
            title={flush ? undefined : title}
            description={description}
            connection={channel.status === 'open' ? undefined : CONNECTION_LABEL[channel.status]}
            actions={actions}
            error={channel.lastError ?? null}
            onDismissError={channel.clearError}
            containerRef={containerRef}
            flush={flush}
        />
    );
};

export default LogsTerminal;
