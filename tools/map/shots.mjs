// Screenshots of the city page: node tools/map/shots.mjs OUT_DIR "name|?query|keys|ms" ...
// Needs playwright-core, installed outside this project (PLAYWRIGHT=/path/to/playwright-core).
const { chromium } = (await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`));
const [out, ...jobs] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
await Promise.all(jobs.map(async (job) => {
  const [name, search, keys, ms] = job.split('|');
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } });
  p.on('console', (m) => { if (m.type() !== 'debug') console.log(name, m.text().slice(0, 600)); }); p.on('pageerror', (e) => console.log(name, 'ERROR', e.message));
  await p.goto(`${process.env.BASE ?? 'http://localhost:5174'}/city.html${search}`); await p.waitForTimeout(1500);
  for (const k of keys ? keys.split('+') : []) await p.keyboard.down(k);
  await p.waitForTimeout(+ms || 0); console.log(name, (await p.textContent('#perf')).replace('\n', '  '), await p.getAttribute('#street', 'aria-label'));
  await p.screenshot({ path: `${out}/${name}.png` });
}));
await b.close();
