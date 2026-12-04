import { describe, expect, it } from 'vitest';
import { highlightLine, lineMatches, plainLine } from '@/shared/components/terminal/log-filter';

describe('log filter', () => {
    it('reads a line without its colour codes', () => {
        expect(plainLine('\x1b[31mGET /cart 500\x1b[0m')).toBe('GET /cart 500');
    });

    it('matches regardless of case and colour', () => {
        expect(lineMatches('\x1b[31mTypeError: boom\x1b[0m', 'typeerror')).toBe(true);
        expect(lineMatches('GET / 200', 'post')).toBe(false);
        expect(lineMatches('anything', '')).toBe(true);
    });

    it('puts every match in reverse video', () => {
        expect(highlightLine('GET /cart then /Cart', 'cart')).toBe('GET /\x1b[7mcart\x1b[27m then /\x1b[7mCart\x1b[27m');
    });
});
