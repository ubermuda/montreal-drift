// Cost of the city: worst views while driving, frame time without the 60 fps cap, download size.
// node tools/map/measure.mjs [overview.png]   with the page being served (see shots.mjs for the settings)
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
const { chromium } = (await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`));
const kb = (n) => `${Math.round(n / 1000)} kB`;
for (const [what, dir, every] of [['centre', '', 1], ['roads', 'roads/', 1], ['the rest', 'outer/', 20]]) { // the rest: every 20th file, times 20
  let raw = 0; let gz = 0; let br = 0; let n = 0; const files = readdirSync(`public/city/${dir}`).filter((f) => statSync(`public/city/${dir}${f}`).isFile());
  for (let i = 0; i < files.length; i += every) { const d = readFileSync(`public/city/${dir}${files[i]}`); n++; raw += d.length; gz += gzipSync(d).length; br += brotliCompressSync(d).length; }
  const all = files.length / n; console.log(`${what}: ${files.length} files, ${kb(raw * all)} raw, ${kb(gz * all)} gzip, ${kb(br * all)} brotli`);
}

const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.goto(`${process.env.BASE ?? 'http://localhost:5174'}/city.html?measure${process.env.QUERY ?? ''}`); await p.waitForFunction(() => window.__city); await p.waitForTimeout(1500);
console.log(await p.evaluate(async () => {
  const { car, prev, city, renderer, draw, stop, ready } = window.__city; await city.rest; stop();
  const gl = renderer.getContext(); const px = new Uint8Array(4);
  const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits for the GPU
  // Look both ways every 80 m along every named street of the centre, and of every 40th tile elsewhere.
  const spots = [];
  const some = city.map.tiles.filter((t) => !t.file.startsWith('outer/')).concat(city.map.tiles.filter((t) => t.file.startsWith('outer/')).filter((t, i) => i % 40 === 0));
  for (const t of some) {
    const inside = [];
    const { readTile } = await import('/src/city/format.js'); const tile = readTile(await (await fetch(`/city/${t.file}`)).arrayBuffer());
    for (const [name, , , l] of tile.streets) for (let i = 0; name && i + 3 < l.length; i += 2) {
      const dx = l[i + 2] - l[i]; const dz = l[i + 3] - l[i + 1]; const d = Math.hypot(dx, dz);
      for (let s = 0; s < d; s += 80) for (const flip of [0, Math.PI]) inside.push({ name, x: l[i] + (dx * s) / d, z: l[i + 1] + (dz * s) / d, h: Math.atan2(-dx, -dz) + flip });
    }
    if (inside.length) spots.push({ t, inside });
  }
  const look = (s) => { for (const c of [car, prev]) Object.assign(c, { x: s.x, z: s.z, heading: s.h, travel: s.h, camYaw: s.h }); draw(1); };
  const views = [];
  for (const { t, inside } of spots) {
    await city.fill(t.x, t.z, 500); for (let i = 0; i < 600 && city.stats.loaded < city.stats.total; i++) { look(inside[0]); await new Promise((r) => { setTimeout(r); }); } // the timing below is without loading
    for (const s of inside) { look(s); s.calls = renderer.info.render.calls; s.tris = renderer.info.render.triangles; }
    finish();
    for (const s of inside) { const from = performance.now(); look(s); const c = performance.now(); finish(); s.cpu = c - from; s.ms = performance.now() - from; views.push(s); }
  }
  const at = (k, q) => { const v = views.map((s) => s[k]).sort((a, z) => a - z); return v[Math.min(v.length - 1, Math.floor(v.length * q))]; };
  const row = (k) => `${k}: median ${at(k, 0.5).toFixed(1)}, 95% ${at(k, 0.95).toFixed(1)}, worst ${at(k, 1).toFixed(1)}`;
  const worst = views.reduce((a, z) => (z.tris > a.tris ? z : a));
  return [`${views.length} views at ${renderer.domElement.width}x${renderer.domElement.height}`, row('calls'), row('tris'), row('cpu'), row('ms'),
    `heaviest view: ${worst.name} ?x=${worst.x.toFixed(0)}&z=${worst.z.toFixed(0)}&heading=${worst.h.toFixed(2)}`,
    `drivable after ${Math.round(ready)} ms from a local server`, JSON.stringify(city.stats), `JS heap ${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB`].join('\n');
}));
// The same, mid-drift with powder, lumps of snow and tracks: a real 3 s slide, then frames drawn back to back.
{
  await p.reload(); await p.waitForFunction(() => window.__city); await p.waitForTimeout(800);
  await p.keyboard.down('w'); await p.waitForTimeout(1500); await p.keyboard.down('a'); await p.keyboard.down('Space'); await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => {
    const { renderer, frame, stop } = window.__city; stop(); const gl = renderer.getContext(); const px = new Uint8Array(4); const ms = []; let clock = performance.now();
    for (let i = 0; i < 120; i++) { const t = performance.now(); frame(clock += 1000 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t); }
    ms.sort((x, y) => x - y); return `mid-drift ms: median ${ms[60].toFixed(1)}, 95% ${ms[114].toFixed(1)}, worst ${ms[119].toFixed(1)}`;
  }));
  for (const k of ['w', 'a', 'Space']) await p.keyboard.up(k);
}
if (process.argv[2]) {
  await p.evaluate(() => { const { scene, camera, render, renderer, city } = window.__city; city.update(0, 0, 1e5); scene.fog.far = 1e6; scene.fog.near = 1e5; camera.position.set(0, 1000, 0); camera.rotation.set(-Math.PI / 2, 0, 0); camera.fov = 53; camera.aspect = 1.6; camera.updateProjectionMatrix(); render(); });
  await p.screenshot({ path: process.argv[2] });
}
await b.close();
