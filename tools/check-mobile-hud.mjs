// Local Vite only. Verify touch HUD behaviour and layout with a second finger on the road.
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
  await page.goto(new URL('/city.html?measure&dots=.45',base).href);
  await page.waitForFunction(()=>window.__city?.city.ready(__city.car.x,__city.car.z));
  await page.locator('#dismiss').tap();
  const visible = id => page.locator(id).isVisible();
  assert.ok(await visible('#controls'));
  const cdp = await page.context().newCDPSession(page);
  const dispatch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const pedal = await page.locator('[data-drive=throttle]').boundingBox();
  const gas = {x:pedal.x+pedal.width/2, y:pedal.y+pedal.height/2,id:1};
  await dispatch('touchStart',gas);
  await page.waitForSelector('body.driving');
  await page.evaluate(()=>__city.stop());
  for (const id of ['#controls','#heat','.rate','#hud-report']) assert.ok(!await visible(id),id);
  const road = {x:185,y:410,id:2};
  await dispatch('touchStart',gas,road);
  await dispatch('touchEnd',road);
  assert.ok(await visible('#controls'));
  assert.equal(await page.evaluate(()=>__city.touch.apply({steer:0},.1).throttle),1);
  await dispatch('touchCancel');

  const draw = (speed,time) => page.evaluate(([speed,time])=>{
    __city.car.speed = speed;
    __city.draw(performance.now()/1000+time);
  },[speed,time]);
  await page.locator('#controls').tap();
  await draw(20,8);
  assert.ok(await visible('#guide'));
  await page.locator('#controls').tap();
  assert.ok(!await visible('#guide'));
  await page.waitForFunction(()=>!document.querySelector('#drive-nav:active'));
  await draw(20,14);
  for (const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1024,768]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await draw(20,15);
    for (const id of ['throttle','brake','drift']) assert.ok(await visible('[data-drive='+id+']'));
    assert.ok(!await visible('#controls'));
    const boxes = [];
    for (const id of ['#map','#street','#sources','#touch-drive']) {
      assert.ok(await visible(id),id);
      const rect = await page.locator(id).boundingBox();
      const {x,y,width:w,height:h} = rect;
      assert.ok(x>=0 && x+w<=width && y>=0 && y+h<=height,JSON.stringify({id,width,rect}));
      for (const b of boxes) assert.ok(x+w<=b.x+.1 || x>=b.x+b.width-.1 || y+h<=b.y+.1 || y>=b.y+b.height-.1, JSON.stringify({width,id,b,rect}));
      boxes.push(rect);
    }
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/driving-'+width+'.jpg'});
  }
  await draw(0,16);
  assert.ok(await visible('#controls'));
  assert.ok(await visible('.rate'));
  assert.deepEqual(errors,[]);
  console.log('Mobile HUD passed multi-touch, overlays, portrait, landscape and stop checks.');
} finally {
  await browser.close();
}
