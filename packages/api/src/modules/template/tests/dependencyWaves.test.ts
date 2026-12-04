import { describe, expect, it } from 'vitest';
import { dependencyWaves } from '../services/dependencyWaves';
import type { TemplateSpec } from '@quantum/contracts/modules/template/domain';

const names = (spec: TemplateSpec) => dependencyWaves(spec).map((wave) => wave.map(([name]) => name));

describe('dependencyWaves', () => {
    it('starts independent services together and a dependent one after the last it needs', () => {
        const spec = { services: {
            web: { image: 'web', depends_on: ['api'] },
            api: { image: 'api', depends_on: ['db', 'cache'] },
            db: { image: 'postgres' },
            cache: { image: 'redis' },
            worker: { image: 'worker', depends_on: ['db'] }
        } } as unknown as TemplateSpec;

        expect(names(spec)).toEqual([['db', 'cache'], ['api', 'worker'], ['web']]);
    });

    it('ignores a dependency the stack does not have, and breaks a loop', () => {
        const spec = { services: {
            a: { image: 'a', depends_on: ['b', 'missing'] },
            b: { image: 'b', depends_on: ['a'] }
        } } as unknown as TemplateSpec;

        expect(names(spec).flat().sort()).toEqual(['a', 'b']);
    });
});
