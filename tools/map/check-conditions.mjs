// With Vite running, use PLAYWRIGHT and BASE as in shots.mjs. Pass --station to also check the real ECCC feed.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--mute-audio', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ timezoneId: 'Asia/Tokyo', viewport: { width: 960, height: 720 } });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let requests = 0;
  const station = process.argv.includes('--station');
  await page.route('**/live/weather', route => {
    requests++;
    return station && requests === 1 ? route.continue() : route.abort('internetdisconnected');
  });
  await page.goto(`${process.env.BASE ?? 'http://localhost:5174'}/city.html?measure&dots=0.5`);
  await page.waitForFunction(() => window.__city);
  await page.keyboard.press('t');
  await page.locator('#panel summary', { hasText: 'Montréal conditions' }).click();
  const time = page.locator('#tune-liveTime'), weather = page.locator('#tune-liveWeather');
  const output = page.locator('output[for=tune-liveWeather]');
  assert.equal(await page.getByRole('switch', { checked: true }).count(), 0);
  assert.equal(requests, 0);
  const fog = () => page.evaluate(() => window.__city.scene.fog.color.getHex());
  const initial = await fog();
  if (station) {
    await weather.check();
    await page.waitForFunction(() => document.querySelector('output[for=tune-liveWeather]').textContent.includes('Observed'));
    console.log(await output.textContent());
    await weather.uncheck();
    await page.waitForFunction(() => !window.__city.params.liveWeather);
    // Start a fresh game with no cached observation for the failed request.
    await page.evaluate(() => localStorage.removeItem('drift-weather-qc-147-v1'));
    await page.reload();
    await page.waitForFunction(() => window.__city);
    await page.keyboard.press('t');
    await page.locator('#panel summary', { hasText: 'Montréal conditions' }).click();
  }
  await weather.check();
  await page.waitForFunction(() => document.querySelector('output[for=tune-liveWeather]').textContent.includes('unavailable'));
  assert.equal(await fog(), initial);
  assert.equal(requests, station ? 2 : 1);
  await page.evaluate(() => { Date.now = () => Date.parse('2026-06-21T17:00Z'); });
  await time.check();
  await page.waitForFunction(() => document.querySelector('output[for=tune-liveTime]').textContent.includes('13:00'));
  assert.notEqual(await fog(), initial);
  await page.getByRole('button', { name: 'Reset all' }).click();
  await page.waitForFunction(colour => window.__city.scene.fog.color.getHex() === colour, initial);
  assert.equal(await page.getByRole('switch', { checked: true }).count(), 0);
  assert.deepEqual(errors, []);
  console.log('Default, opt-in, offline fallback, Montréal daylight and reset passed.');
} finally { await browser.close(); }
