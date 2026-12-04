import { GatewayError } from '@pollium/readable/app/errors';
import { TerminalGatewayErrors } from '@quantum/contracts/modules/repository/errors';
import type { Connection } from '@pollium/readable/gateway/Gateway';
import type { TerminalSession, TerminalSink } from './TerminalSessionService';

const dimension = (raw: unknown): number => {
    if(typeof raw !== 'number' || !Number.isInteger(raw) || raw <= 0) throw GatewayError.MalformedFrame();
    return raw;
};

/* The open terminal of each socket on a terminal channel, which the repository and stack terminals share. */
export default class TerminalSessions{
    readonly #sessions = new WeakMap<Connection, TerminalSession>();

    sinkFor(connection: Connection): TerminalSink{
        return {
            output: (data) => { connection.send('terminal.output', data); },
            exit: (code) => { connection.send('terminal.exit', { code }); }
        };
    }

    attach(connection: Connection, session: TerminalSession): void{
        this.#sessions.get(connection)?.destroy();
        this.#sessions.set(connection, session);
    }

    write(connection: Connection, input: unknown): void{
        if(typeof input !== 'string') throw GatewayError.MalformedFrame();
        this.#of(connection).write(input);
    }

    resize(connection: Connection, cols: unknown, rows: unknown): Promise<void>{
        const size = { cols: dimension(cols), rows: dimension(rows) };
        return this.#of(connection).resize(size.cols, size.rows);
    }

    close(connection: Connection): void{
        this.#sessions.get(connection)?.destroy();
        this.#sessions.delete(connection);
    }

    #of(connection: Connection): TerminalSession{
        const session = this.#sessions.get(connection);
        if(!session) throw TerminalGatewayErrors.NotJoined();
        return session;
    }
}
