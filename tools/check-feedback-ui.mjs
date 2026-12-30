// Run with BASE, PLAYWRIGHT and CHROMIUM as in map/shots.mjs against localhost.
// All network requests are blocked except local reads and the test-only mock API.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const base = new URL(process.env.BASE ?? 'http://localhost:5173');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname));
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM, args:['--mute-audio','--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ hasTouch:true, serviceWorkers:'block' });
  // Keep the English checks explicit. The initial language is French.
  await page.addInitScript(() => localStorage.setItem('drift-welcome-language','en'));
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base.origin) {
      if (url.hostname.endsWith('githubusercontent.com') || url.hostname.endsWith('github.com')) errors.push('Unexpected GitHub request');
      return route.abort();
    }
    if (url.pathname === '/api/github/session') return route.fulfill({json:{available:false,login:null}});
    if (url.pathname === '/api/feedback') {
      requests.push(req.postDataJSON());
      if (req.headers().cookie || req.headers().referer) errors.push('Unexpected identifying headers');
      if (requests.length % 2) return route.fulfill({ status:503, json:{ok:false} });
      return route.fulfill({ status:202, json:{ok:true,delayed:true,id:req.postDataJSON().id} });
    }
    return req.method() === 'GET' ? route.continue() : route.abort();
  });
  const at = selector => page.locator(selector).first();
  const car = () => page.evaluate(() => [__city.car.x, __city.car.z, __city.car.heading]);
  const fits = async selector => assert.ok(await at(selector).evaluate(node => {
    const r = node.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 &&
      node.scrollWidth <= node.clientWidth + 1;
  }), selector);
  const preview = async () => {
    await at('#feedback form .send').tap();
    await at('#feedback [data-send]:enabled').waitFor();
  };
  async function publish() {
    const send = at('#feedback [data-send]');
    assert.equal(await at('[data-account] button').isHidden(),true);
    const body = await at('#feedback [data-source] pre').textContent();
    const title = await at('#feedback h3').textContent();
    await send.tap();
    await at('#feedback [role=alert]:not(:empty)').waitFor();
    assert.match(await send.textContent(),/Publish to GitHub/);
    const received = page.waitForResponse(r=>r.url().endsWith('/api/feedback'));
    await send.tap();
    const response = await received;
    assert.equal(response.status(),202);
    await at('#feedback [data-success]').waitFor();
    assert.match(await at('#feedback [data-receipt]').textContent(),/posting is delayed/);
    const report = requests.at(-1);
    assert.deepEqual(report,requests.at(-2));
    assert.equal(report.publish,true);
    assert.equal(report.consentVersion,1);
    assert.deepEqual(report.preview,{body,title});
    await at('#feedback [data-success] button').tap();
    await at('#feedback').waitFor({state:'detached'});
    return report;
  }
  for (const width of [1200, 320]) {
    await page.setViewportSize({width,height:750});
    const shot = async (name,selector) => {
      await fits(selector);
      if (process.env.SHOTS) await at(selector).screenshot({path:`${process.env.SHOTS}/${name}-${width}.png`});
    };
    await page.goto(base+'city.html?measure&dots=0.5');
    await page.waitForFunction(() => window.__city?.city.ready(__city.car.x,__city.car.z));
    await page.waitForTimeout(500);
    const start = requests.length;
    await at('#controls').tap();
    await shot('controls','#guide');
    await at('#report').tap();
    const preset = at('#feedback select[name=preset]');
    await at('[value=model]').check();
    assert.ok(await preset.isHidden());
    await at('[name=title]').fill('Model draft');
    await page.keyboard.press('Escape');
    await at('#feedback').waitFor({state:'detached'});

    const shortcut = page.getByRole('button',{name:'Report a bug',exact:true});
    await fits('#hud-report');
    assert.equal(await at('#hud-report span').isVisible(), width > 600);
    await shortcut.press('Space');
    assert.ok(await at('[value=bug]').isChecked());
    assert.equal(await at('[name=title]').inputValue(),'');
    const gap = 'Gap between building and ground';
    await preset.selectOption({label:gap});
    assert.equal(await at('[name=title]').inputValue(),gap);
    assert.ok(await at('[name=details]').inputValue());
    await shot('preset','#feedback');
    await preview();
    assert.ok((await at('#feedback h3').innerText()).includes(gap));
    await at('#feedback [data-edit]').tap();
    await at('[name=details]').fill('My own description');
    await preset.selectOption({label:'Invisible collision'});
    assert.equal(await at('[name=title]').inputValue(),'Invisible collision');
    assert.equal(await at('[name=details]').inputValue(),'My own description');
    await at('[value=model]').check();
    assert.equal(await at('[name=title]').inputValue(),'Model draft');
    await page.keyboard.press('Escape');
    await at('#feedback').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>document.activeElement.id),'hud-report');
    await shortcut.tap();
    assert.ok(await at('[value=bug]').isChecked());
    assert.equal(await at('[name=details]').inputValue(),'My own description');
    const parked = await car();
    assert.equal(await page.locator('[name=include]').count(),0);
    await at('[name=title]').fill('Uneven road near a crossing');
    await at('[name=details]').pressSequentially('wasd r g j h');
    await at('[name=details]').fill('The car bounced as I crossed the painted lane.');
    await shot('form','#feedback');
    await preview();
    assert.equal(requests.length,start);
    assert.ok(await at('#feedback img').evaluate(img=>img.naturalWidth > 0));
    const trace = await at('#feedback article details pre').textContent();
    await at('[data-retake]').tap();
    await at('#feedback [data-shot]:not(:empty)').waitFor();
    assert.equal(trace,await at('#feedback article details pre').textContent());
    await fits('#feedback');
    if (process.env.SHOTS) {
      await page.setViewportSize({width,height:1500});
      await at('#feedback').evaluate(d=>d.scrollTop=0);
      await shot('review','#feedback');
      await page.setViewportSize({width,height:750});
    }
    assert.deepEqual(await car(),parked);
    assert.equal(requests.length,start);
    const drive = await at('#feedback article a').getAttribute('href');
    assert.equal(new URL(drive).origin,'https://montreal-drift.pages.dev');
    const report=await publish();
    assert.ok(report.preview.body.includes('[Drive there]('+drive+')'));
    assert.ok(report.preview.body.includes('https://raw.githubusercontent.com/ubermuda/montreal-drift/feedback-images/'));
    for (const [key,value] of Object.entries(report.position)) {
      assert.equal(new URL(drive).searchParams.get(key),String(value));
    }
    assert.equal(report.page,'city');
    assert.ok(Number.isFinite(report.position.heading));
    assert.match(report.screenshot,/^data:image\/jpeg;base64,/);
    assert.equal(trace,JSON.stringify(report.trace));
    assert.ok(report.trace.samples.length);
    assert.ok(report.trace.samples.every(([age])=>age>=0 && age<=15000));
    await page.keyboard.down('w');
    await page.waitForFunction(([x,z]) => Math.hypot(__city.car.x-x,__city.car.z-z) > .05, parked);
    await page.keyboard.up('w');
    for (const name of ['gallery','compendium']) {
      await page.goto(base+name+'.html');
      await shot(name,'body header');
      await at('#report').tap();
      await at('[name=title]').fill('Example '+name+' '+width);
      await at('[name=details]').fill('Issue with layout @example [ghost](https://example.org) <img src=x>');

      await preview();
      assert.match(await at('#feedback article').innerText(),/basic report/);
      assert.equal(await page.locator('#feedback article a, #feedback article img').count(),0);
      const basic=await publish();
      assert.equal(basic.page,name);
      assert.equal(basic.basic,true);
      assert.equal(basic.trace,undefined);
      if (name === 'gallery') await at('article .report').tap();
      else {
        await at('.row button').tap();
        await at('dialog .actions button:has-text("Feedback")').tap();
      }
      await at('[value=model]').check();
      await at('[name=title]').fill('Example site '+width);
      await at('[name=details]').fill('Please check the stairs.');
      await preview();
      assert.match(await at('#feedback article').innerText(),/Compendium ID/);
      await fits('#feedback');
      const model=await publish();
      assert.equal(model.type,'model');
      assert.ok(model.siteId);
      assert.equal(model.page,undefined);
    }
    console.log('Feedback UI checks passed at width',width);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
