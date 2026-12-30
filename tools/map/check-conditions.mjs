// With Vite running, use PLAYWRIGHT and BASE as in shots.mjs. Pass --station to also check the real ECCC feed.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ timezoneId: 'Asia/Tokyo', viewport: { width: 960, height: 720 } });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', error => { console.error(error.message); errors.push(error.message); });
  page.on('console', m => { if (m.text().includes('THREE.WebGLProgram: Shader Error')) errors.push(m.text()); });
  let requests = 0, warm = false;
  await page.route(/station_(information|status)\.json|\/live\/traffic$/, route => route.abort('internetdisconnected'));
  const station = process.argv.includes('--station');
  await page.route('**/live/weather', route => {
    requests++; console.log('Station request', requests, warm ? 'rain fixture' : '');
    if (warm) return route.fulfill({ json: { at: Date.parse('2026-06-21T17:00Z'), temp: 24, condition: 'Rain' } });
    return station && requests === 1 ? route.continue() : route.abort('internetdisconnected');
  });
  await page.goto(`${process.env.BASE ?? 'http://localhost:5174'}/city.html?measure&dots=0.5`);
  await page.waitForFunction(() => window.__city);
  await page.keyboard.press('t');
  const openGroups = page.locator('#panel details[open] > summary');
  assert.deepEqual(await openGroups.allTextContents(), ['Montréal conditions']);
  assert.equal(await openGroups.locator('svg.ui-icon[aria-hidden=true]').count(), 1);
  const time = page.locator('#tune-liveTime'), weather = page.locator('#tune-liveWeather');
  const output = page.locator('output[for=tune-liveWeather]');
  assert.equal(await page.getByRole('switch', { checked: true }).count(), 0);
  assert.equal(requests, 0);
  const fog = () => page.evaluate(() => window.__city.scene.fog.color.getHex());
  const initial = await fog();
  const sunny = page.getByRole('button', { name: 'Sunny Montréal' });
  const search = page.getByRole('searchbox', { name: 'Find a setting' });
  await search.fill('grip');
  assert.equal(await sunny.isVisible(), false);
  await search.fill('sunny');
  assert.equal(await sunny.isVisible(), true);
  await search.fill('');
  assert.deepEqual(await openGroups.allTextContents(), ['Montréal conditions']);
  await sunny.click();
  await page.waitForFunction(() => window.__city.season.road === 'dry');
  assert.notEqual(await fog(), initial);
  assert.equal(await page.getByRole('switch', { checked: true }).count(), 0);
  await page.reload();
  await page.waitForFunction(() => window.__city?.season.road === 'dry');
  await page.keyboard.press('t');
  assert.equal(await sunny.getAttribute('aria-pressed'), 'true');
  assert.equal(requests, 0);
  await page.getByRole('button', { name: 'Winter dusk' }).click();
  await page.waitForFunction(colour => window.__city.scene.fog.color.getHex() === colour, initial);
  if (station) {
    await weather.check();
    await page.waitForFunction(() => document.querySelector('output[for=tune-liveWeather]').textContent.includes('Observed'));
    console.log(await output.textContent());
    // Expire the observation to check that a failed refresh restores winter.
    await page.evaluate(() => { const later = Date.now() + 3 * 3600000; Date.now = () => later; });
  } else await weather.check();
  await page.waitForFunction(() => document.querySelector('output[for=tune-liveWeather]').textContent.includes('unavailable'));
  assert.equal(await fog(), initial);
  assert.equal(requests, station ? 2 : 1);
  assert.equal(await page.evaluate(() => window.__city.season.gripMultiplier), 1);
  await weather.uncheck();
  await page.waitForFunction(() => !document.querySelector('output[for=tune-liveWeather]').textContent);
  warm = true;
  await page.evaluate(() => { Date.now = () => Date.parse('2026-06-21T17:00Z'); });
  await time.check();
  await page.waitForFunction(() => document.querySelector('output[for=tune-liveTime]').textContent.includes('13:00'));
  assert.notEqual(await fog(), initial);
  await page.getByRole('button', { name: 'Live Montréal' }).click();
  await page.waitForFunction(() => window.__city.season.road === 'wet' || document.querySelector('output[for=tune-liveWeather]').textContent.includes('unavailable'));
  console.log('Warm preset', await output.textContent());
  assert.equal(await page.evaluate(() => window.__city.season.road), 'wet');
  await page.waitForFunction(() => [...document.querySelectorAll('.live input:checked')].every(input => {
    const status = input.closest('.live').querySelector('output').textContent;
    return status && !/Loading|Checking/.test(status);
  }));
  assert.equal(await page.locator('.live input:enabled:not(:checked)').count(), 0);
  assert.ok(await page.evaluate(() => {
    const { season, params } = window.__city;
    return season.snowCover === 0 && season.drivingParams().grip !== params.grip;
  }));
  console.log(await page.locator('.live output').allTextContents());
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await sunny.click();
  await page.waitForFunction(() => window.__city.season.road === 'dry');
  assert.equal(await page.getByRole('switch', { checked: true }).count(), 0);
  assert.equal(await output.textContent(), '');
  await page.getByRole('button', { name: 'Winter dusk' }).click();
  await page.waitForFunction(colour => window.__city.scene.fog.color.getHex() === colour, initial);
  assert.equal(await page.getByRole('switch', { checked: true }).count(), 0);
  assert.ok(await page.evaluate(() => {
    const { season, params } = window.__city;
    return season.snowCover === 1 && season.drivingParams() === params;
  }));
  assert.deepEqual(errors, []);
  console.log('Default, opt-in, offline fallback, Montréal daylight and reset passed.');
} finally { await browser.close(); }
