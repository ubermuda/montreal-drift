// Local Vite only, with the same variables as check-feedback-ui.mjs.
// No external requests, real playback, sign-in or report submissions.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const base = new URL(process.env.BASE ?? 'http://localhost:5173');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname));
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM, args:['--mute-audio','--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ serviceWorkers:'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base.origin || req.method() !== 'GET') return route.abort();
    if (url.pathname === '/api/github/session') return route.fulfill({json:{available:true,login:null}});
    return route.continue();
  });
  await page.addInitScript(() => {
    localStorage.setItem('drift-welcome-seen','1');
    window.Audio = class {
      play() { return Promise.reject(new DOMException('', 'NotAllowedError')); }
      pause() {}
      removeAttribute() {}
      load() {}
    };
  });
  const at = selector => page.locator(selector);
  const click = selector => at(selector).click();
  const close = () => page.keyboard.press('Escape');
  async function check(selector, name) {
    const panel = at(selector);
    await panel.waitFor();
    assert.ok(await panel.evaluate(e => e.scrollWidth <= e.clientWidth + 1), name);
    if (process.env.SHOTS) await panel.screenshot({path:`${process.env.SHOTS}/${name}-${page.viewportSize().width}.png`});
  }
  await page.goto(base+'city.html?measure&dots=0.5');
  await page.waitForFunction(() => window.__city?.city.ready(__city.car.x,__city.car.z));
  await page.evaluate(() => { __city.stop(); __city.draw(1); });
  for (const width of [1200,320]) {
    await page.setViewportSize({width,height:800});
    await click('#gps-open');
    assert.equal(await at('#gps-find input').getAttribute('placeholder'), 'Adresse, rue ou lieu');
    await check('#gps-find','gps');
    await at('#gps-find input').fill('métro');
    assert.deepEqual(await at('#gps-nearby button:visible').allTextContents(),['Supermarchés Metro','Stations de métro']);
    await page.getByRole('button',{name:'Stations de métro'}).click();
    await at('#gps-0 small').filter({hasText:'Station de métro'}).waitFor();
    await check('#gps-find','metro');
    await click('#gps-0 button[aria-label]');
    await check('#gps-find','map');
    await close();
    await click('#radio-open');
    assert.equal(await at('#radio-state').textContent(),'Station internationale');
    await click('#radio-play');
    await at('#radio-error').filter({hasText:'Ton navigateur'}).waitFor();
    await check('#radio','radio');
    await click('#radio-new');
    await check('#radio','local');
    await close();
    await click('#hud-report');
    await at('#feedback select').selectOption({label:'Voiture coincée'});
    assert.equal(await at('#feedback [name=title]').inputValue(),'Voiture coincée');
    await check('#feedback','form');
    await click('#feedback form .send');
    await at('#feedback [data-send]:enabled').waitFor();
    assert.match(await at('#feedback [data-account]').textContent(),/Se connecter avec GitHub/);
    await check('#feedback','preview');
    await close();
  }
  assert.deepEqual(errors, []);
  console.log('French GPS, radio and feedback passed at 1200px and 320px.');
} finally { await browser.close(); }
