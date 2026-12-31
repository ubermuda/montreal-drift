// Exercise real WebGL resource restoration locally, with no external services.
import assert from 'node:assert/strict';
const {chromium} = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const base = new URL(process.env.BASE ?? 'http://localhost:5173');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
const browser = await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:540,height:340},hasTouch:true,isMobile:true});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url = new URL(route.request().url());
    if (url.origin !== base.origin || url.pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });
  const url = new URL('/city.html?measure&dots=.45',base);
  const ready = () => page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));
  const modal = page.locator('#graphics-paused');
  const retry = modal.locator('.graphics-retry');
  const lose = async () => {
    await page.evaluate(()=>{
      window.ext = __city.renderer.getContext().getExtension('WEBGL_lose_context');
      ext.loseContext();
    });
    await modal.waitFor();
  };
  const position = () => page.evaluate(()=>[__city.car.x,__city.car.z,__city.car.speed]);
  // Start hidden, then foreground the tab after initial resize but before
  // the map is available. No window resize event will correct the camera.
  await page.addInitScript(()=>{
    if (!location.search.includes('midLoad')) return;
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    const fetch = window.fetch;
    window.fetch = function (resource,...args) {
      if (String(resource).endsWith('/city/map.json')) {
        window.initialWidth = document.querySelector('#view').width;
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
      }
      return fetch.call(this,resource,...args);
    };
  });
  url.searchParams.set('midLoad','1');
  await page.goto(url.href);
  await ready();
  assert.deepEqual(await page.evaluate(()=>[initialWidth,__city.renderer.domElement.width,__city.camera.aspect]),
    [300,Math.floor(540*.45),540/340]);
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(()=>__city.car.speed>2);
  await lose();
  const frozen = await position();
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('Escape');
  await page.keyboard.press('r');
  await page.waitForTimeout(750);
  assert.deepEqual(await position(),frozen);
  assert.equal(await modal.evaluate(el=>el.matches(':modal') && el.contains(document.activeElement)),true);
  assert.match(await modal.innerText(),/Jeu en pause/);
  await page.setViewportSize({width:590,height:370});
  await page.evaluate(()=>ext.restoreContext());
  await modal.waitFor({state:'hidden'});
  // WebGL has a transient drawing buffer. Read synchronously on the same frame.
  const samples = await page.evaluate(()=>{
    const {renderer,render}=__city;
    const gl=renderer.getContext();
    render();
    const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
    const pixels = new Uint8Array(w*h*4), colors = new Set();
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    for (let i=1;i<8;i++) for (let j=1;j<8;j++) {
      const offset = (Math.floor(h*j/8)*w+Math.floor(w*i/8))*4;
      colors.add(pixels.slice(offset,offset+4).join());
    }
    return {colors:colors.size,triangles:renderer.info.render.triangles,width:gl.drawingBufferWidth};
  });
  assert.ok(samples.colors>8 && samples.triangles>1000 && samples.width===Math.floor(590*.45),JSON.stringify(samples));
  console.log('Restored',samples);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/context-restored.jpg'});
  await page.waitForFunction(x=>__city.car.speed<x,frozen[2]);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const background = await position();
  await page.waitForTimeout(200);
  assert.deepEqual(await position(),background);
  await lose();
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await retry.waitFor({timeout:12000});
  assert.equal(page.url(),url.href);
  await retry.click();
  await page.waitForURL(/graphics=low/);
  await ready();
  assert.ok(await page.evaluate(()=> {
    const renderer = __city.renderer;
    return renderer.getPixelRatio()<=.7 && !renderer.shadowMap.enabled && !renderer.getContext().getContextAttributes().antialias;
  }));
  await page.addInitScript(()=>{
    localStorage.setItem('drift-welcome-language','en');
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type==='webgl2' ? null : original.call(this,type,...args);
    };
  });
  await page.reload();
  await page.locator('.no-webgl #welcome').waitFor();
  assert.match(await page.locator('#intro').innerText(),/WebGL 2.*quit the browser completely/);
  assert.ok(await page.locator('#welcome .graphics-retry').isHidden());
  await page.goto(url.href);
  await page.locator('.no-webgl #welcome .graphics-retry').waitFor();
  assert.deepEqual(errors,[]);
  console.log('WebGL loss, pause, redraw, one manual restart and blocked startup passed.');
} finally { await browser.close(); }
