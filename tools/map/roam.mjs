// Drives across the whole island at a steady speed while the map loads ahead: is every frame quick, is anything missing, does memory stay level?
// node tools/map/roam.mjs [SPEED_KMH]   settings as in shots.mjs, plus NET=megabits per second, CPU=slowdown (4 = four times slower), SHOT=file.png
const { chromium } = (await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`));
const speed = +(process.argv[2] ?? 260) / 3.6; const net = +(process.env.NET ?? 0); const cpu = +(process.env.CPU ?? 0);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); const c = await p.context().newCDPSession(p);
p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 300)); });
await c.send('Network.enable'); await c.send('Network.setCacheDisabled', { cacheDisabled: true });
if (net) await c.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: (net * 1e6) / 8, uploadThroughput: 1e6 });
if (cpu) await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
await p.addInitScript(() => { window.times = []; let last = performance.now(); const next = (n) => { window.times.push(n - last); last = n; requestAnimationFrame(next); }; requestAnimationFrame(next); });
const said = Date.now(); await p.goto(`${process.env.BASE ?? 'http://localhost:5174'}/city.html?measure${process.env.QUERY ?? ''}`); await p.waitForFunction(() => window.__city, null, { timeout: 120000 }); console.log(`can drive after ${((Date.now() - said) / 1000).toFixed(1)} s`);
await p.evaluate(() => window.__city.city.rest); console.log(`all in view after ${((Date.now() - said) / 1000).toFixed(1)} s`); await p.waitForTimeout(3000);
const state = () => p.evaluate(() => { window.gc?.(); const { renderer, city, traffic, scene } = window.__city; let objects = 0; scene.traverse(() => { objects++; }); return `heap ${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB, ${renderer.info.memory.geometries} shapes, ${objects} objects, ${city.solids.cars.length} parked cars, ${traffic.lanes.length} lanes, ${city.stats.loaded}/${city.stats.total} tiles, slowest tile ${city.stats.slowest.toFixed(1)} ms`; });
const frames = async (what) => console.log(what, await p.evaluate(() => { const s = window.times.splice(0).sort((x, y) => x - y); const over = (n) => s.filter((v) => v > n).length; return `${s.length} frames, median ${s[s.length >> 1].toFixed(1)} ms, over 20: ${over(20)}, over 34: ${over(34)}, over 50: ${over(50)}, worst ${s.at(-1).toFixed(0)} ms`; }));
await frames('while loading:'); console.log(await state());
// Straight lines from the start to the ends of the island and back, whatever is in the way.
const stops = [[0, 0], [-9000, 6500], [-26000, 9000], [-30500, 8500], [-20000, 2500], [-9000, -4500], [2500, -13500], [6500, -20500], [2500, -9000], [0, 0]];
for (let i = 1; i < stops.length; i++) {
  const r = await p.evaluate(({ from, to, speed }) => new Promise((done) => {
    const { car, prev, city } = window.__city; const long = Math.hypot(to[0] - from[0], to[1] - from[1]); const h = Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])); let s = 0; let last = performance.now(); let held = 0; let bare = 0; let n = 0;
    const go = (t) => {
      const dt = Math.min(0.1, (t - last) / 1000); last = t; n++; if (city.ready(car.x, car.z)) s += speed * dt; else held += dt; if (!city.ready(car.x, car.z, 480)) bare++;
      if (s >= long) { done({ held, bare, n }); return; }
      const x = from[0] + ((to[0] - from[0]) * s) / long; const z = from[1] + ((to[1] - from[1]) * s) / long; for (const o of [car, prev]) Object.assign(o, { x, z, heading: h, travel: h, camYaw: h, speed: 0, pushX: 0, pushZ: 0, spin: 0 }); requestAnimationFrame(go);
    }; requestAnimationFrame(go);
  }), { from: stops[i - 1], to: stops[i], speed });
  await frames(`to ${stops[i]}: held ${r.held.toFixed(1)} s, something missing before the fog in ${r.bare} of ${r.n} frames;`); if (i % 3 === 0) console.log(await state());
}
await p.waitForTimeout(3000); console.log(await state()); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, scale: 'css' });
await b.close();
