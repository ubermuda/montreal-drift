// Local Vite only. Simulate hardware events and iOS permission prompts.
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
  await page.addInitScript(() => {
    window.granted = false;
    window.requests = 0;
    DeviceOrientationEvent.requestPermission = async () => {
      window.requests++;
      return window.granted ? 'granted' : 'denied';
    };
  });
  await page.goto(new URL('/city.html?measure&dots=.45',base).href);
  await page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));

  assert.equal(await page.evaluate(()=>window.requests), 0);
  await page.locator('#dismiss').tap();
  const tilt = page.locator('#tilt');
  const fire = (beta,gamma) => page.evaluate(([beta,gamma]) => {
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma}));
  },[beta,gamma]);
  const read = () => page.evaluate(()=>__city.touch.apply({steer:0}, .1));
  const showMenus = async () => {
    if (await page.locator('body.driving').count()) await page.touchscreen.tap(192,315);
  };
  const toggleTilt = async () => {
    await showMenus();
    await page.locator('#controls').tap();
    await tilt.tap();
  };
  await toggleTilt();
  assert.match(await page.locator('#touch-status').innerText(),/inclinaison indisponible/i);
  const cdp = await page.context().newCDPSession(page);
  const point = async (selector,id) => {
    const b = await page.locator(selector).boundingBox();
    return {x:Math.round(b.x+b.width/2), y:Math.round(b.y+b.height/2),id};
  };
  const dispatch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  for (const selector of ['#view','#hud','#controls','#sources','#map']) {
    assert.equal(await page.locator(selector).evaluate(el=>getComputedStyle(el).touchAction), 'manipulation', selector);
  }
  const gas = await point('[data-drive=throttle]',1);
  const drift = await point('[data-drive=drift]',2);
  const left = await point('[data-drive=left]',3);
  const right = await point('[data-drive=right]',4);
  const brake = await point('[data-drive=brake]',5);
  const moved = () => page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const scale = () => page.evaluate(()=>visualViewport.scale);
  const initialScale = await scale();
  for (const {x,y} of [gas, {x:192,y:315}]) {
    await page.touchscreen.tap(x,y);
    await page.touchscreen.tap(x,y);
  }
  await moved();
  assert.equal(await scale(),initialScale);
  const start = await page.evaluate(()=>[__city.car.x, __city.car.z, __city.car.heading]);
  await dispatch('touchStart',gas);
  await dispatch('touchStart',gas,left);
  await page.waitForFunction(([x,z,h])=>Math.hypot(__city.car.x-x,__city.car.z-z)>1 && __city.car.heading > h+.01,start);
  await page.evaluate(()=>__city.stop());

  // A drift with three fingers and with just two thumbs.
  await dispatch('touchStart',gas,left,drift);
  assert.deepEqual(await read(),{steer:1, throttle:1, drift:true});
  await dispatch('touchCancel');
  assert.deepEqual(await read(),{steer:0});
  await dispatch('touchStart',right);
  await dispatch('touchStart',right,gas);
  await dispatch('touchMove',right,{...drift,id:gas.id});
  await moved();
  assert.deepEqual(await read(),{steer:-1, throttle:1, drift:true});
  await dispatch('touchMove',right,gas);
  await moved();
  assert.deepEqual(await read(),{steer:-1, throttle:1});
  await dispatch('touchEnd');
  await dispatch('touchStart',brake);
  assert.equal((await read()).brake,1);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await read(),{steer:0});
  await dispatch('touchEnd');

  await page.evaluate(()=>window.granted = true);
  await toggleTilt();
  await dispatch('touchStart',gas); // awaiting the first sensor event
  await fire(40, 0);
  assert.deepEqual(await read(),{steer:0, throttle:1});
  await fire(40, 30);
  const rolling = await read();
  assert.ok(rolling.throttle && rolling.steer < -.5);
  await dispatch('touchStart',gas,left);
  assert.deepEqual(await read(),{steer:1, throttle:1});
  await dispatch('touchEnd');
  assert.ok((await read()).steer < -.5, 'arrows temporarily override tilt');
  await dispatch('touchStart',gas);
  const heading = await page.evaluate(()=> {
    __city.renderer.setAnimationLoop(__city.frame);
    return __city.car.heading;
  });
  await page.waitForFunction(h=>__city.car.steer < -.2 && __city.car.heading < h-.01,heading);
  await page.evaluate(()=>__city.stop());
  await dispatch('touchEnd');
  await page.evaluate(()=>{
    Object.defineProperty(screen.orientation,'angle',{value:90});
    screen.orientation.dispatchEvent(new Event('change'));
  });
  await fire(0,30);
  assert.deepEqual(await read(),{steer:0});
  await fire(22,30);
  assert.ok((await read()).steer < -.5);
  // No sensor readings after the next rotation. The UI must fall back
  // to arrows instead of claiming that steering is still enabled.
  await page.evaluate(()=>screen.orientation.dispatchEvent(new Event('change')));
  assert.equal(await tilt.getAttribute('aria-pressed'),'false');
  await page.waitForFunction(()=>!document.querySelector('#tilt').disabled,null,{timeout:5000});
  assert.match(await page.locator('#touch-status').innerText(),/inclinaison indisponible/i);
  await showMenus();
  await dispatch('touchStart',gas);
  await page.evaluate(()=>document.querySelector('#toggle').click());
  assert.deepEqual(await read(),{steer:0});
  await dispatch('touchEnd');
  await page.locator('#toggle').tap();
  await page.evaluate(()=>__city.renderer.setAnimationLoop(__city.frame));
  for (const [width,height] of [[320,568],[390,844],[844,390],[568,320],[720,310],[1024,768]]) {
    await page.setViewportSize({width,height});
    for (const language of ['en','fr']) {
      const labels = await page.evaluate(lang=>{
        if (!document.documentElement.lang.startsWith(lang)) document.querySelector('#guide-language').click();
        return [...document.querySelectorAll('#touch-drive button')].map(el=>{
          const box = el.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(el.lastChild);
          const text = range.getBoundingClientRect();
          return {label:el.textContent, name:el.getAttribute('aria-label'), action:getComputedStyle(el).touchAction,
            size:Math.min(box.width,box.height), padding:Math.min(text.left-box.left,box.right-text.right)};
        });
      },language);
      assert.deepEqual(labels.slice(2).map(b=>b.label), language==='fr' ? ['Frein','Drift','Gaz'] : ['Brake','Drift','Gas']);
      for (const b of labels) assert.ok(b.name && b.size >= 47 && b.action==='none' && (!b.label || b.padding >= 5), JSON.stringify({width,language,b}));
    }
    assert.ok(await page.evaluate(() => {
      const rects = [...document.querySelectorAll('#touch-drive button, #map, #sources, .rate, #street')].map(el => el.getBoundingClientRect());
      return rects.every((a,i) => a.left >= 0 && a.right <= innerWidth && a.bottom <= innerHeight && a.top >= 0
        && rects.slice(i+1).every(b => !b.width || a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top));
    }),width+'px controls');
    if (process.env.SHOTS) await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/touch-'+width+'.jpg',quality:80});
  }
  assert.deepEqual(errors,[]);
  console.log('Touch controls passed');
} finally { await browser.close(); }
