import { defineConfig } from 'vite';

// Several checkouts can share one node_modules, so each port keeps its own cache.
export default defineConfig(({ command }) => ({
  cacheDir: command === 'serve' ? `node_modules/.vite-${process.argv[process.argv.indexOf('--port') + 1] ?? 'dev'}` : undefined,
  worker: { format: 'es' },
  build: { rollupOptions: { input: ['index.html', 'city.html', 'preview.html', 'gallery.html', 'compendium.html', 'registry.html'] } },
}));
