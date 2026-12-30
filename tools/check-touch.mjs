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
  await tilt.tap();
  assert.match(await page.locator('#touch-status').innerText(),/Glisse plutôt/);
  const cdp = await page.context().newCDPSession(page);
  const point = async (selector,id) => {
    const b = await page.locator(selector).boundingBox();
    return {x:Math.round(b.x+b.width/2), y:Math.round(b.y+b.height/2),id};
  };
  const dispatch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const gas = await point('[data-drive=throttle]',1);
  const drift = await point('[data-drive=drift]',2);
  const start = await page.evaluate(()=>[__city.car.x, __city.car.z]);
  await dispatch('touchStart',gas);
  await page.waitForFunction(([x,z])=>Math.hypot(__city.car.x-x,__city.car.z-z)>1,start);
  await page.evaluate(()=>__city.stop());
  // Gas pressed before first activation can otherwise own drag steering
  // for the entire turn. Activate the button without releasing the pedal.
  await page.evaluate(()=>window.granted = true);
  await tilt.press('Enter');
  await fire(40,0);
  await fire(40,30);
  const rolling = await read();
  assert.ok(rolling.throttle && rolling.steer < -.5, JSON.stringify(rolling));
  const heading = await page.evaluate(()=> {
    __city.renderer.setAnimationLoop(__city.frame);
    return __city.car.heading;
  });
  await page.waitForFunction(h=>__city.car.steer < -.2 && __city.car.heading < h-.01,heading);
  await page.evaluate(()=>__city.stop());
  await dispatch('touchEnd');
  await tilt.tap();
  await dispatch('touchStart',gas);
  await dispatch('touchStart',gas,drift);
  await dispatch('touchMove',{...gas,x:gas.x-55},drift);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const turn = await read();
  assert.equal(turn.throttle,1);
  assert.ok(turn.drift && turn.steer > .5, JSON.stringify(turn));
  const road = {x:150,y:400,id:4};
  await dispatch('touchStart',gas,drift,road);
  await dispatch('touchMove',gas,drift,{...road,x:215});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.ok((await read()).steer < -.5);
  await dispatch('touchCancel');
  assert.deepEqual(await read(),{steer:0});
  await dispatch('touchStart',await point('[data-drive=brake]',3));
  assert.equal((await read()).brake,1);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await read(),{steer:0});
  await dispatch('touchEnd');
  await tilt.tap();
  await dispatch('touchStart',gas); // awaiting the first sensor event
  await fire(40, 5);
  assert.deepEqual(await read(),{steer:0, throttle:1});
  await fire(40, 30);
  assert.ok((await read()).steer < -.5);
  await dispatch('touchStart',gas,road);
  assert.ok((await read()).steer < -.5, 'a resting finger must not block tilt');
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
  // to drag instead of claiming that steering is still enabled.
  await page.evaluate(()=>screen.orientation.dispatchEvent(new Event('change')));
  assert.equal(await tilt.getAttribute('aria-pressed'),'false');
  await page.waitForFunction(()=>!document.querySelector('#tilt').disabled,null,{timeout:5000});
  assert.match(await page.locator('#touch-status').innerText(),/Glisse plutôt/);
  await dispatch('touchStart',gas);
  await page.evaluate(()=>document.querySelector('#toggle').click());
  assert.deepEqual(await read(),{steer:0});
  await dispatch('touchEnd');
  await page.locator('#toggle').tap();
  await page.evaluate(()=>__city.renderer.setAnimationLoop(__city.frame));
  for (const [width,height] of [[320,568],[390,844],[844,390],[568,320],[1024,768]]) {
    await page.setViewportSize({width,height});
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
