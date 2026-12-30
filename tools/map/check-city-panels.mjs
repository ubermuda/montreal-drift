// Run against Vite with PLAYWRIGHT, CHROMIUM and BASE as in shots.mjs.
// Set SHOTS to a directory to also save the desktop and phone views.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM, args:['--mute-audio','--enable-unsafe-swiftshader'] });
const base = process.env.BASE ?? 'http://localhost:5173';
const sizes = [[1280,800],[390,844]];
try {
  const page = await browser.newPage({ hasTouch:true, viewport:{width:640,height:480} });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const key = k => page.keyboard.press(k);
  const at = sel => page.locator(sel).first();
  async function check(name,sel) {
    await at(sel).waitFor();
    const fits = await at(sel).evaluate(e => {
      const r = e.getBoundingClientRect();
      return r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1 && e.scrollWidth<=e.clientWidth+1;
    });
    assert.ok(fits,name);
    if (process.env.SHOTS) {
      await page.waitForTimeout(200);
      await page.screenshot({path:`${process.env.SHOTS}/${page.viewportSize().width}-${name}.png`});
    }
  }
  // Stub both playback and external navigation. Reject any real station request.
  await page.route('https://radio.oldforge.tech/**', route => {
    errors.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('drift-welcome-language','en');
    window.open = url => { window.externalPlayer = url; };
    window.Audio = class {
      constructor() { window.tuner = this; }
      play() { this.paused = false; this.readyState = 4; this.onplaying(); return Promise.resolve(); }
      pause() { this.paused = true; }
      removeAttribute() { this.src = ''; }
      load() { this.error = null; }
    };
  });
  await page.goto(base+'/city.html?measure&dots=0.65',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));
  await page.evaluate(async () => {
    const {stop,city,car,draw} = __city;
    stop();
    await city.fill(car.x,car.z,500);
    draw(1);
  });
  // SVGs are decorative. Each icon-only control must still have its own accessible name.
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('button:has(svg.ui-icon)')]
    .filter(b => !b.textContent.trim() && !b.getAttribute('aria-label')).map(b => b.outerHTML)), []);
  assert.equal(await page.locator('#drive-nav button:not(#fullscreen) > svg.ui-icon[aria-hidden="true"]').count(), 5);
  assert.equal(await page.locator('#radio-uk svg.ui-icon').count(), 1);
  for (const [width,height] of [...sizes,[740,360]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>{ __city.draw(1); done(); })));
    const menu = at('#drive-menu');
    const reveal = async () => { if (await menu.isVisible()) await menu.tap(); };
    await reveal();
    await at('#controls').tap();
    await check('controls','#guide');
    assert.equal(await page.locator('#guide :is(dt, summary, nav a) > svg.ui-icon[aria-hidden=true]:first-child').count(), 15);
    assert.ok(await at('#touch-help summary').isVisible());
    const gamepad = at('#guide summary[data-icon=Gamepad2]');
    await gamepad.tap();
    assert.ok(await gamepad.evaluate(s => s.parentElement.open));
    await gamepad.focus();
    await key('Enter');
    assert.ok(await gamepad.evaluate(s => !s.parentElement.open));
    await key('Escape');
    await at('#guide').waitFor({state:'hidden'});
    await reveal();
    await at('#gps-open').tap();
    await check('search','#gps-find');
    assert.ok(await at('#gps-find input').evaluate(e=>e===document.activeElement));
    await page.getByRole('button',{name:'Pick on map'}).tap();
    await at('.gps-tools button').tap();
    await check('map','#gps-find');
    await at('#gps-picker .back').click();
    await page.getByRole('button',{name:'Banks',exact:true}).tap();
    await at('#gps-1').waitFor();
    await key('ArrowDown');
    assert.equal(await at('#gps-find input').getAttribute('aria-activedescendant'),'gps-1');
    await check('results','#gps-find');
    await at('#gps-1 button[aria-label]').click();
    await check('landing','#gps-find');
    await key('Escape');
    await at('#gps-find').waitFor({state:'hidden'});
    if (width===390) {
      await key('g');
      await page.fill('#gps-find input','1455 Peel');
      await at('#gps-0').waitFor();
      await key('Enter');
      await page.evaluate(()=>__city.draw(2));
      await page.waitForFunction(()=>__gps.state().way);
      await page.evaluate(()=>__city.draw(3));
      await check('guidance','#gps-sign');
      assert.ok(await at('#gps-sign .turn svg.ui-icon').isVisible());
      await key('g');
      await at('#gps-stop').tap();
      assert.ok(await at('#gps-sign').isHidden());
    }
    await reveal();
    await at('#radio-open').focus();
    await key('Enter');
    await check('radio','#radio');
    assert.ok(await page.evaluate(() => !window.tuner.src));
    await key(']');
    assert.ok(await page.evaluate(() => !window.tuner.src));
    await at('#radio-play').tap();
    assert.equal(await at('#radio-state').textContent(),'Live');
    assert.match(await page.evaluate(() => window.tuner.src), /piano\/radio.mp3$/);
    await at('#radio-prev').tap();
    assert.match(await page.evaluate(() => window.tuner.src), /global\/radio.mp3$/);
    await key('k');
    assert.equal(await page.evaluate(() => window.tuner.src),'');
    await key('k');
    await page.evaluate(() => { window.tuner.error = { code: 2 }; window.tuner.onerror(); });
    assert.match(await at('#radio-error').textContent(), /Network error/);
    await check('radio-error','#radio');
    assert.equal(await at('#radio-play').textContent(),'Retry');
    await at('#radio-stations').selectOption({label:'Old Forge Sound System'});
    assert.equal(await page.evaluate(() => window.tuner.src),'');
    await at('#radio-play').tap();
    assert.match(await page.evaluate(() => window.tuner.src), /dub\/radio.mp3$/);
    await key(']');
    assert.match(await page.evaluate(() => window.tuner.src), /minimal\/radio.mp3$/);
    assert.equal(await page.evaluate(() => window.externalPlayer),undefined);
    await at('#radio-uk').waitFor({state:'hidden'});
    assert.match(await at('#radio-external summary').textContent(), /UK listeners only/);
    await at('#radio-external summary').tap();
    await check('radio-uk','#radio');
    assert.match(await at('#radio-uk-note').textContent(), /451.*worldwide.*Global.*Piano.*Sound System.*Minimal/);
    assert.equal(await page.evaluate(() => window.externalPlayer),undefined);
    assert.match(await page.evaluate(() => window.tuner.src), /minimal\/radio.mp3$/);
    assert.equal(await at('#radio-error').textContent(), '');
    await at('#radio-uk').tap();
    await at('#radio-uk').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(() => window.externalPlayer),'https://radio.oldforge.tech/uk');
    assert.equal(await page.evaluate(() => window.tuner.src),'');
    await page.evaluate(() => { delete window.externalPlayer; });
    await at('#radio-new').tap();
    // Empty local file fixtures exercise selection without playing audio.
    await page.fill('#radio-name','Morning');
    await page.setInputFiles('#radio-files',['First','Second'].map(name=>({
      name:name+'.wav',mimeType:'audio/wav',buffer:Buffer.alloc(0),
    })));
    await key(']');
    assert.equal(await at('#radio-title-track').textContent(),'Second.wav');
    await at('#radio-mix').tap();
    assert.equal(await at('#radio-mix').getAttribute('aria-pressed'),'true');
    await check('player','#radio');
    await at('#radio-mix').tap();
    await at('#radio-remove').click();
    await key('Escape');
    await at('#radio').waitFor({state:'hidden'});
    const returnFocus = await menu.isVisible() ? menu : at('#radio-open');
    assert.ok(await returnFocus.evaluate(e=>e===document.activeElement));
  }
  await page.goto(base+'/gallery.html',{waitUntil:'domcontentloaded'});
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const trigger = at('#kind > button');
    await trigger.focus();
    await key('ArrowDown');
    await key('End');
    await check('chooser','#kind .choices');
    await key('Enter');
    assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    await trigger.tap();
    await key('Escape');
    assert.ok(await trigger.evaluate(e=>e===document.activeElement));
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
