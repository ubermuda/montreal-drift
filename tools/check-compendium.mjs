// Run with Vite, BASE, PLAYWRIGHT and CHROMIUM as in tools/map/shots.mjs.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM, args:['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ hasTouch:true });
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async text => { window.copied = text; };
  });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const find = selector => page.locator(selector);
  const ready = () => find('#list[aria-busy=false] .row').first().waitFor();
  await page.goto(`${process.env.BASE ?? 'http://localhost:5174'}/compendium.html?id=vehicle%3Ataxi`);
  await find('dialog canvas').waitFor();
  await find('dialog canvas').press('ArrowLeft');
  await page.keyboard.press('Escape');
  assert.ok(!new URL(page.url()).searchParams.has('id'));
  for (const width of [1366, 960, 768, 390, 320]) {
    await page.setViewportSize({width, height:740});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
    assert.ok((await find('.row').first().boundingBox()).y < 500, 'First result at ' + width);
  }
  await find('.advanced summary').press('Enter');
  await find('#statuses button').filter({hasText:'Prêt à modéliser'}).tap();
  await ready();
  await find('#render button').filter({hasText:'Procédural'}).tap();
  await ready();
  await find('.advanced summary').tap();
  assert.match(await find('#applied').innerText(), /Prêt à modéliser/);
  assert.equal(new URL(page.url()).searchParams.get('render'),'Procedural');
  assert.equal(new URL(page.url()).searchParams.get('status'),'Ready');
  assert.equal(await find('.row .badge[data-state="Procedural"]').count(), await find('.row').count());
  assert.doesNotMatch(await find('#list').innerText(),/Define scope|Ready to model|Start →/);
  await find('#share').tap();
  await find('#share:disabled').waitFor();
  assert.equal(await page.evaluate(() => window.copied), page.url());
  await find('#next').tap();
  await ready();
  assert.equal(new URL(page.url()).searchParams.get('page'), '2');
  await find('#clear').tap();
  await ready();
  assert.equal(await find('#applied').textContent(), '');
  await find('#render button').filter({hasText:'Modélisé'}).tap();
  await ready();
  assert.equal(await find('.row .badge[data-state="Modelled"]').count(),await find('.row').count());
  await find('#category > button').tap();
  await find('#category [role=menuitemradio]').filter({hasText:'Véhicules'}).tap();
  await ready();
  await find('#search').fill('taxi');
  await ready();
  assert.equal(await find('.row').count(), 1);
  await find('.row .action').tap();
  await find('dialog canvas').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('id'), 'vehicle:taxi');
  await find('dialog .close').tap();
  await page.evaluate(() => localStorage.setItem('drift-welcome-language','en'));
  await page.reload();
  await ready();
  assert.equal(await find('html').getAttribute('lang'),'en');
  assert.equal(await find('.row .action').innerText(),'Details');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
