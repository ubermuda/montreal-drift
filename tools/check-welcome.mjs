// Run against local Vite with BASE, PLAYWRIGHT and CHROMIUM as in tools/map/shots.mjs.
// Only mock sharing, the clipboard and the feedback account. Never submit a report.
import assert from 'node:assert/strict';
const {chromium} = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const base = new URL(process.env.BASE ?? 'http://localhost:5173');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await page.route('**/*',route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== base.origin || request.method() !== 'GET') return route.abort();
    if (url.pathname === '/api/github/session') return route.fulfill({json:{available:false,login:null}});
    return route.continue();
  });
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      share:{value:async data => { window.sharedData = data; }},
      clipboard:{value:{writeText:async text => {
        if (window.denied) throw Error();
        window.clip = text;
      }}},
    });
    Object.defineProperty(navigator,'getGamepads',{value: () => window.mockPads || []});
  });
  const at = id => page.locator('#'+id);
  const open = async () => {
    await at('controls').click();
    await at('show-welcome').click();
    await at('welcome').waitFor();
  };
  const url = base+'city.html?measure&dots=0.6';
  await page.goto(url);
  await page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));
  const contribute = at('hud-contribute');
  assert.equal(await contribute.getAttribute('href'),'https://github.com/ubermuda/montreal-drift/blob/main/CONTRIBUTING.md');
  assert.equal(await contribute.innerText(),'Contribuer');
  assert.equal(await at('welcome').getAttribute('lang'),'fr-CA');
  assert.ok(await at('desktop-hint').isVisible());
  assert.equal(await at('controls').innerText(),'Commandes');
  assert.equal(await at('hud-report').getAttribute('aria-label'),'Signaler un problème');
  assert.equal(await at('panel').locator('h2').textContent(),'Réglages');
  assert.equal(await page.locator('html').getAttribute('lang'),'fr-CA');
  await at('language').click();
  assert.equal(await at('controls').innerText(),'Controls');
  assert.equal(await at('panel').locator('h2').textContent(),'Tuning');
  assert.ok(await at('desktop-hint').isVisible());
  assert.equal(await at('welcome').getAttribute('lang'),'en');
  await at('share').click();
  await at('copy').click();
  assert.deepEqual(await page.evaluate(()=>[sharedData.url,clip]),[base+'city.html',base+'city.html']);
  await at('save').click();
  assert.ok(await at('bookmark').isVisible());
  await at('save').click();
  await page.keyboard.down('ArrowUp');
  await at('welcome').waitFor({state:'hidden'});
  await page.keyboard.up('ArrowUp');
  assert.ok(await contribute.isVisible());
  assert.equal(await contribute.innerText(),'Contribute');
  await at('controls').click();
  await at('guide-language').click();
  assert.equal(await at('guide-language').innerText(),'English');
  assert.equal(await at('toggle').innerText(),'Réglages');
  await at('guide-language').click();
  await at('controls').click();
  await open();
  await page.evaluate(()=>{window.mockPads = [{connected:true,mapping:'standard',buttons:[{value:1}],axes:[0]}];});
  await at('welcome').waitFor({state:'hidden'});
  await page.evaluate(()=>{window.mockPads = [];});
  await open();
  for (const [width,height] of [[390,844],[320,568],[740,360]]) {
    await page.setViewportSize({width,height});
    for (const language of ['fr-CA','en']) {
      await at('language').click();
      assert.equal(await at('welcome').getAttribute('lang'),language);
      assert.equal(await contribute.innerText(),language === 'en' ? 'Contribute' : 'Contribuer');
      assert.ok(await contribute.evaluate(el => {
        const {left,right} = el.getBoundingClientRect();
        const tools = document.querySelector('#tools').getBoundingClientRect();
        return left > document.querySelector('#controls').getBoundingClientRect().right &&
          right < tools.left && tools.right <= innerWidth && el.querySelector('img').naturalWidth > 0;
      }));
      if (width < 600) assert.ok(await at('mobile-hint').isVisible());
      assert.ok(await at('welcome').evaluate(el => {
        const rect = el.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight && el.scrollWidth <= el.clientWidth;
      }));
    }
  }
  await page.evaluate(()=>{window.denied=true;});
  await at('copy').click();
  await at('manual-copy').waitFor();
  assert.equal(await at('manual-copy').inputValue(),base+'city.html');
  await at('request-place').click();
  await at('feedback').waitFor();
  assert.ok(await page.locator('#feedback input[value=model]').isChecked());
  await page.keyboard.press('Escape');
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, opts) {
      return type === 'webgl2' ? null : original.call(this,type,opts);
    };
  });
  await page.goto(url);
  await page.locator('.no-webgl #welcome').waitFor();
  assert.equal(await at('welcome').getAttribute('lang'),'en');
  assert.ok(await at('copy').isVisible());
  assert.match(await at('intro').textContent(),/WebGL 2/);
  assert.deepEqual(errors,[]);
  console.log('Welcome, driving, sharing, contribution and fallback checks passed.');
} finally { await browser.close(); }
