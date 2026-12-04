import { readableConfig } from '@pollium/readable/app/vite';

/* The api and the template seed, each its own file in dist/, both run by plain Node. */
export default readableConfig({
    build: {
        ssr: true,
        rollupOptions: {
            input: { server: 'src/server.ts', 'seed-templates': 'scripts/seed-templates.ts' },
            output: { entryFileNames: '[name].js' }
        }
    }
});
