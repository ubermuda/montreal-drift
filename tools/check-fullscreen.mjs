// Local Vite only. Exercise mobile navigation, native fullscreen and iPhone fallback.
import assert from 'node:assert/strict';
const {chromium} = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const base = new URL(process.env.BASE ?? 'http://localhost:5173');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({hasTouch:true, isMobile:true, viewport:{width:390,height:844}});
  const errors = [];
  page.on('pageerror',e => errors.push(e.message));
  await page.route('**/*',route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  const load = async () => {
    await page.goto(new URL('/city.html?measure&dots=.45',base).href);
    await page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));
    await page.evaluate(()=>__city.stop());
    if (await page.locator('#dismiss').isVisible()) await page.locator('#dismiss').tap();
  };
  await load();
  const menu = page.locator('#drive-menu'), fs = page.locator('#fullscreen');
  const expanded = async value => assert.equal(await menu.getAttribute('aria-expanded'),String(value));
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg'});
  };
  for (const [width,height] of [[320,568],[386,840],[390,844],[501,900],[600,960],[768,1024],[1024,768],[700,310],[568,260]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.evaluate(()=>__city.draw(performance.now()/1000));
    const landscape = height<=510;
    assert.equal(await menu.isVisible(),landscape);
    assert.equal(await page.locator('#hud-contribute').isVisible(),!landscape);
    if (landscape) {
      await expanded(false);
      await fs.waitFor({state:'hidden',timeout:2500});
      await menu.tap();
      await expanded(true);
    }
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#drive-nav')).opacity==='1');
    const tools = await page.locator('#drive-nav :is(button,a):visible').evaluateAll(nodes=>nodes.map(n=>({
      id:n.id, label:n.ariaLabel || n.title || n.textContent.trim(),...n.getBoundingClientRect().toJSON(),
    })));
    assert.equal(tools.length,landscape?6:7,JSON.stringify({width,tools}));
    let right = 0;
    for (const item of tools) {
      assert.ok(item.label && item.width>=36 && item.height>=40 && item.x>=right-.1 && item.right<=width+.1,JSON.stringify({width,item,right}));
      right=item.right;
    }
    await shot(width);
    if (landscape) {
      await page.keyboard.press('Escape');
      await expanded(false);
      await menu.tap();
      await page.touchscreen.tap(200,140);
      await expanded(false);
    }
  }
  await page.evaluate(()=>{__city.car.speed=25;__city.draw(performance.now()/1000);});
  assert.ok(await menu.isVisible());
  await menu.tap();
  await page.locator('#controls').tap();
  await expanded(false);
  assert.ok(await page.locator('#guide').isVisible());
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.activeElement.id==='drive-menu',null,{timeout:1500});
  for (const [button,panel] of [['#gps-open','#gps-find'],['#toggle','#panel']]) {
    await menu.tap();
    await page.locator(button).tap();
    await expanded(false);
    await page.locator(panel).waitFor({timeout:2500});
    await page.keyboard.press('Escape');
    await page.locator(panel).waitFor({state:'hidden',timeout:2500});
    await page.waitForFunction(()=>document.activeElement.id==='drive-menu',null,{timeout:1500});
  }
  await menu.tap();
  assert.match(await fs.getAttribute('aria-label'),/Passer en plein écran/);
  await fs.tap();
  await page.waitForFunction(()=>document.fullscreenElement===document.documentElement,null,{timeout:5000});
  await expanded(false);
  await page.waitForFunction(()=>document.getElementById('fullscreen').ariaLabel==='Quitter le plein écran',null,{timeout:3000});
  if (await menu.isVisible()) await menu.tap();
  await fs.tap();
  await page.waitForFunction(()=>!document.fullscreenElement);
  await menu.tap();
  await page.setViewportSize({width:390,height:844});
  await menu.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.querySelector('#drive-menu').getAttribute('aria-expanded')==='false' && !document.querySelector('#drive-nav').inert,null,{timeout:2000});
  await expanded(false);

  await page.addInitScript(()=>{
    Object.defineProperty(document,'fullscreenEnabled',{value:false});
    Object.defineProperty(navigator,'standalone',{value:false});
  });
  await page.setViewportSize({width:568,height:260});
  await load();
  await menu.tap();
  await fs.tap();
  await expanded(false);
  const help = page.locator('#fullscreen-help');
  await help.waitFor();
  assert.match(await help.innerText(),/Safari.*écran d’accueil/);
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#fullscreen-help')).opacity==='1');
  await shot('safari');
  await help.locator('button').tap();
  await help.waitFor({state:'hidden'});
  await page.evaluate(async()=> (await import('/src/i18n.js')).setLanguage('en'));
  await menu.tap();
  await fs.tap();
  assert.match(await help.innerText(),/Add to Home Screen/);
  assert.deepEqual(errors,[]);
  console.log('Mobile toolbar, native fullscreen, iPhone fallback and language checks passed.');
} finally { await browser.close(); }
