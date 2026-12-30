// Local Vite only. No live reports or radio playback.
import assert from 'node:assert/strict';
const {chromium} = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const base = new URL(process.env.BASE ?? 'http://localhost:5173');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url = new URL(route.request().url());
    if (url.origin !== base.origin || url.pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });
  await page.goto(new URL('/city.html?measure&dots=.45',base).href);
  await page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));
  await page.evaluate(()=>__city.stop());
  const at = id => page.locator('#'+id);
  await at('dismiss').tap();
  await at('welcome').waitFor({state:'hidden'});
  for (const preference of ['no-preference','reduce']) {
    await page.emulateMedia({reducedMotion:preference});
    const duration = await page.locator('[data-drive=throttle]').evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration));
    assert.equal(duration > 0, preference==='no-preference');
    for (const [button,id] of [['show-welcome','welcome'],['controls','guide'],['sources','attribution'],['toggle','panel'],['gps-open','gps-find'],['radio-open','radio'],['hud-report','feedback']]) {
      await page.evaluate(async ({button,id,animated})=>{
        const get = name => document.getElementById(name);
        const enter = () => get(button).click();
        const leave = el => {
          if (id === 'welcome') get('dismiss').click();
          else if (id === 'gps-find') get(button).click();
          else if (el.tagName === 'DIALOG') el.close();
          else if (el.hasAttribute('popover')) el.hidePopover();
          else get(button).click();
        };
        function check(el,phase) {
          const opacity = el.getAnimations().find(a=>a.transitionProperty==='opacity');
          if (!!opacity !== animated) throw Error(id+' '+phase+' motion mismatch');
          return opacity?.finished;
        }
        enter();
        await check(get(id),'open');
        const el = get(id);
        leave(el);
        check(el,'close')?.catch(() => {});
        if (animated && getComputedStyle(el).pointerEvents !== 'none') throw Error(id+' blocks taps');
        // Reopen before the exit animation completes, including modal teardown.
        await new Promise(r=>requestAnimationFrame(r));
        enter();
        await Promise.allSettled(get(id).getAnimations().map(a=>a.finished));
        if (document.querySelectorAll('#'+id).length !== 1 || getComputedStyle(get(id)).opacity !== '1') throw Error(id+' did not reopen');
        leave(get(id));
      },{button,id,animated:preference==='no-preference'});
      await at(id).waitFor({state:'hidden'});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Motion, rapid reopen and reduced motion passed.');
} finally {
  await browser.close();
}
