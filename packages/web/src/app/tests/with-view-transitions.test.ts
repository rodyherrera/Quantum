import { describe, expect, it } from 'vitest';
import { appRoutes } from '@pollium/readable-react/app/mount';
import { appOptions } from '@/app/options';
import { staysWithinLayout } from '@/app/with-view-transitions';
import type { RouteObject } from 'react-router-dom';

const routes = (): RouteObject[] => appRoutes(appOptions);

const stays = (from: string, to: string): boolean => staysWithinLayout(routes(), from, to);

describe('staysWithinLayout', () => {
    it('transitions between pages that only share the dashboard chrome', () => {
        expect(stays('/codespaces', '/applications')).toBe(false);
        expect(stays('/applications', '/settings/organization')).toBe(false);
    });

    it('reads past a query string and a hash on the target', () => {
        expect(stays('/codespaces', '/applications?tab=1')).toBe(false);
        expect(stays('/codespaces', '/applications#top')).toBe(false);
    });

    it('accepts the object form of a target', () => {
        expect(staysWithinLayout(routes(), '/codespaces', { pathname: '/applications' })).toBe(false);
    });

    it('transitions when there is no target to compare', () => {
        expect(staysWithinLayout(routes(), '/codespaces', null)).toBe(false);
    });

    it('ignores a target that is not an absolute path', () => {
        expect(staysWithinLayout(routes(), '/codespaces', 'applications')).toBe(false);
    });
});
