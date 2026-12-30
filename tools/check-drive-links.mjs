// With Vite running, use PLAYWRIGHT, CHROMIUM and BASE as in map/shots.mjs.
// Use --site with a local tools/site.sh build served at BASE for production links.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM, args:['--enable-unsafe-swiftshader'] });
const base = process.env.BASE ?? 'http://localhost:5174';
const site = process.argv.includes('--site');
try {
  const page = await browser.newPage({hasTouch:true});
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  if (!site) {
    // Use the real Vite loaders, including compressed footprints and optional modules.
    await page.route('**/audit.html', route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Audit</title>'}));
    await page.goto(base+'/audit.html');
    const report = await page.evaluate(async () => {
      const { loadRegistry } = await import('/src/city/contribution-data.js');
      const { prepare } = await import('/src/city/registry-filters.js');
      const { destination } = await import('/src/city/drive-arrival.js');
      const { rows, drive, notes } = await loadRegistry();
      const counts = {}, categories = new Set();
      const { entries } = prepare(rows);
      for (const row of entries) {
        const { label, href, hint } = drive(row);
        counts[label] = (counts[label] || 0)+1;
        if (hint?.startsWith('Outside mapped tiles')) counts.gaps = (counts.gaps || 0)+1;
        if (row.category === 'Vehicles' || row.status === 'Preview only') {
          if (href) throw Error('Unexpected link '+row.id);
        } else if (!Number.isFinite(row.x) || !Number.isFinite(row.z)) {
          if (href && !href.startsWith('/city.html?find=')) throw Error('Unlocated '+row.id);
        } else if (label !== 'Outside map') {
          const url = new URL(href,location.href);
          const point = destination(url.searchParams);
          if (url.pathname !== '/city.html' || point?.x !== row.x || point?.z !== row.z) throw Error('Wrong pin '+row.id);
          categories.add(row.category);
        }
      }
      return { counts, categories:categories.size, total:entries.length, notes:notes.filter(n=>n.includes('unavailable')) };
    });
    console.log(report);
    assert.ok(report.categories >= 23 && report.total > 390000);
    assert.deepEqual(report.notes,[]);
  }
  const find = selector => page.locator(selector);
  for (const [id,width,expected] of [['lead:L676',390,/At the map pin/],['store:osm:node:3956137109',1280,/^[1-9]\d* m from the map pin/]]) {
    await page.setViewportSize({width,height:800});
    await page.goto(base+'/compendium.html?q='+encodeURIComponent(id));
    const result = find('.row .drive-link');
    await result.waitFor();
    const href = await result.getAttribute('href');
    assert.ok(href.startsWith(site ? '/?drive=' : '/city.html?drive='));
    await find('.row button').first().click();
    const detail = find('dialog .drive-link');
    assert.equal(await detail.getAttribute('href'),href);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    const selected = page.url();
    if (width === 390) await detail.tap();
    else {
      await page.keyboard.press('Escape');
      await result.press('Enter');
    }
    await find('#gps-sign .line').filter({hasText:expected}).waitFor();
    console.log(href,await find('#gps-sign').innerText());
    await page.goBack();
    if (width === 390) {
      await detail.waitFor();
      assert.equal(page.url(),selected);
    } else await result.waitFor();
    assert.equal(new URL(page.url()).searchParams.get('q'),id);
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
