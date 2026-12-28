import { defineConfig } from 'vite';

// Three pages: the handling lot, the city, and one building of buildings/ in its street. Several checkouts can share one node_modules, so each port keeps its own cache.
export default defineConfig(({ command }) => ({
  cacheDir: command === 'serve' ? `node_modules/.vite-${process.argv[process.argv.indexOf('--port') + 1] ?? 'dev'}` : undefined,
  build: { rollupOptions: { input: ['index.html', 'city.html', 'preview.html'] } },
}));
