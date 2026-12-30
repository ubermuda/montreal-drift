// Local Vite only. Stub all account actions, the callback popup and publication.
// No requests are allowed to reach GitHub or a report handler.
import assert from 'node:assert/strict';
const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const base = new URL(process.env.BASE ?? 'http://localhost:5173');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const context = await browser.newContext({hasTouch:true,serviceWorkers:'block'});
  const page = await context.newPage();
  // Keep the English checks explicit. The initial language is French.
  await page.addInitScript(() => localStorage.setItem('drift-welcome-language','en'));
  const errors = [], reports = [];
  let login = null, status = 201;
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== base.origin) return route.abort();
    if (url.pathname === '/api/github/session') return route.fulfill({json:{available:true,login}});
    if (url.pathname === '/api/github/login') {
      assert.equal(request.method(),'POST');
      assert.ok(!request.postData());
      login = 'example-driver';
      return route.fulfill({contentType:'text/html',body:
        '<script>window.opener.postMessage({type:"mtl-github",ok:true},location.origin);window.close()</script>'});
    }
    if (url.pathname === '/api/github/logout') {
      assert.equal(request.method(),'POST');
      login = null;
      return route.fulfill({status:204});
    }
    if (url.pathname === '/api/feedback') {
      const report = request.postDataJSON();
      reports.push(report);
      return route.fulfill({status,json:{ok:status===201,id:report.id,issue:42}});
    }
    return request.method() === 'GET' ? route.continue() : route.abort();
  });
  const at = selector => page.locator('#feedback '+selector);
  const account = at('[data-account] strong');
  const publish = at('[data-send]');
  for (const width of [1200,320]) {
    login = null;
    const before = reports.length;
    await page.setViewportSize({width,height:780});
    await page.goto(base+'city.html?measure&dots=0.5');
    await page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));
    await page.locator('#hud-report').tap();
    await at('select[name=preset]').selectOption({label:'Car stuck'});
    await at('form .send').tap();
    await at('[data-send]:enabled').waitFor();
    const markdown = await at('[data-source] pre').textContent();
    assert.ok(markdown.includes('https://raw.githubusercontent.com/'));
    const signin = page.getByRole('button',{name:'Sign in with GitHub'});
    const signout = page.getByRole('button',{name:'Sign out'});
    await signin.tap();
    await signout.waitFor();
    assert.match(await account.textContent(),/@example-driver/);
    await at('[data-send]:enabled').waitFor();
    const instant = await at('[data-source] pre').textContent();
    assert.ok(instant.includes('https://montreal-drift.pages.dev/api/feedback/image/'));
    await signout.tap();
    await signin.waitFor();
    assert.doesNotMatch(await account.textContent(),/@example-driver/);
    await at('[data-send]:enabled').waitFor();
    assert.equal(await at('[data-source] pre').textContent(),markdown);
    await signin.tap();
    await signout.waitFor();
    assert.equal(reports.length,before);
    assert.ok(await page.locator('#feedback').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if (process.env.SHOTS) {
      await publish.scrollIntoViewIfNeeded();
      await page.locator('#feedback').screenshot({path:`${process.env.SHOTS}/signed-${width}.png`});
    }
    for (status of [401,403,409]) {
      await publish.tap();
      await at('[role=alert]:not(:empty)').waitFor();
      if (status===401) {
        assert.ok(await publish.isDisabled());
        await page.getByRole('button',{name:'Check account'}).tap();
        await signout.waitFor();
      }
      assert.match(await account.textContent(),/@example-driver/);
    }
    status = 201;
    await publish.tap();
    await at('[data-issue]').waitFor();
    assert.equal(await at('[data-issue]').getAttribute('href'),'https://github.com/ubermuda/montreal-drift/issues/42');
    assert.equal(reports.length,before+4);
    for (const report of reports.slice(before)) {
      assert.equal(report.githubLogin,'example-driver');
      assert.ok(report.screenshot.startsWith('data:image/jpeg;base64,'));
      assert.equal(report.preview.body,instant);
    }
    console.log('Signed report checks passed at width',width);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
