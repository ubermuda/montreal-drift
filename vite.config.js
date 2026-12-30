import { defineConfig } from 'vite';
import { gzipSync } from 'node:zlib';

import { stationResponse } from './functions/live/weather.js';

// Share a station response locally too, since Vite does not run Pages Functions.
function weather(server) {
  let pending, expires = 0;
  server.middlewares.use('/live/weather', async (req, res) => {
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    if (Date.now() >= expires) {
      expires = Date.now() + 600000;
      pending = stationResponse().then(async response => {
        if (!response.ok) expires = Date.now() + 60000;
        return { status: response.status, body: await response.text() };
      });
    }
    const { status, body } = await pending;
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(body);
  });
}

// Keep the source and raw fallback unchanged. The packed sibling inherits
// the source content hash. Avoid .gz because some hosts decode it automatically.
const cityBinaries = {
  name: 'city-binaries',
  apply: 'build',
  generateBundle(_, bundle) {
    for (const asset of Object.values(bundle)) {
      if (asset.type === 'asset' && /\/(montreal|facades|skyline)-[^/]+\.bin$/.test(asset.fileName)) {
        this.emitFile({ type:'asset', fileName:asset.fileName + '.packed', source:gzipSync(asset.source, { level:9 }) });
      }
    }
  },
};

export default defineConfig(({ command }) => ({
  // Several checkouts can share one node_modules, so each port keeps its own cache.
  cacheDir: command === 'serve' ? `node_modules/.vite-${process.argv[process.argv.indexOf('--port') + 1] ?? 'dev'}` : undefined,
  plugins: [cityBinaries, { name: 'weather', configureServer: weather, configurePreviewServer: weather }],
  worker: { format: 'es' },
  build: { rollupOptions: { input: ['index.html', 'city.html', 'preview.html', 'gallery.html', 'compendium.html', 'registry.html'] } },
}));
