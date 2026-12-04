// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;

/* A line as the filter reads it: without its colour codes. */
export const plainLine = (line: string): string => line.replace(ANSI, '');

/* Whether a line holds the query, which comes in lower case. */
export const lineMatches = (line: string, query: string): boolean => query === '' || plainLine(line).toLowerCase().includes(query);

/* The line without its colours and with every match in reverse video, so what was asked for stands out. */
export const highlightLine = (line: string, query: string): string => {
    const text = plainLine(line);
    if(query === '') return text;
    const lower = text.toLowerCase();
    let out = '';
    let from = 0;
    for(let at = lower.indexOf(query); at >= 0; at = lower.indexOf(query, from)){
        out += `${text.slice(from, at)}\x1b[7m${text.slice(at, at + query.length)}\x1b[27m`;
        from = at + query.length;
    }
    return out + text.slice(from);
};
