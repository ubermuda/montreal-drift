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
  const settle = () => page.evaluate(async () => {
    // Wait only for finite HUD effects, never the game's rendering loop.
    const nodes = document.querySelectorAll('#drive-nav,#map,#sources,#street,.rate,#heat');
    await Promise.all([...nodes].flatMap(node => node.getAnimations().map(anim => anim.finished.catch(() => {}))));
  });
  const visible = id => page.locator(id).isVisible();
  assert.ok(await visible('#controls'));
  const cdp = await page.context().newCDPSession(page);
  const dispatch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const pedal = await page.locator('[data-drive=throttle]').boundingBox();
  const gas = {x:pedal.x+pedal.width/2, y:pedal.y+pedal.height/2,id:1};
  await dispatch('touchStart',gas);
  await page.waitForSelector('body.driving');
  await page.evaluate(()=>__city.stop());
  await settle();
  for (const id of ['#controls','#heat','.rate','#hud-report']) assert.ok(!await visible(id),id);
  const road = {x:185,y:410,id:2};
  await dispatch('touchStart',gas,road);
  await dispatch('touchEnd',road);
  await settle();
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
  await page.locator('#guide').waitFor({state:'hidden'});
  await page.waitForFunction(()=>!document.querySelector('#drive-nav:active'));
  await draw(20,14);
  const layout = async (width,height,landscape) => {
    await settle();
    const boxes = [];
    for (const id of ['#map','#street','#sources','#touch-drive']) {
      assert.ok(await visible(id),id);
      const rect = await page.locator(id).boundingBox();
      const {x,y,width:w,height:h} = rect;
      assert.ok(x>=0 && x+w<=width && y>=0 && y+h<=height,JSON.stringify({id,width,rect}));
      for (const b of boxes) assert.ok(x+w<=b.x+.1 || x>=b.x+b.width-.1 || y+h<=b.y+.1 || y>=b.y+b.height-.1, JSON.stringify({width,id,b,rect}));
      boxes.push(rect);
    }
    const [map,street,credit] = boxes;
    if (!landscape) {
      assert.ok(map.y > height / 2 && street.y >= map.y+map.height, 'Original lower-left layout');
      return;
    }
    assert.ok(map.x <= 48 && map.y <= 30, 'Top-left minimap');
    assert.ok(Math.abs(map.y-street.y) < .1 && Math.abs(street.x+street.width/2-width/2) < .1, 'Street centred at the top');
    assert.ok(Math.abs(map.x-credit.x)<.1 && Math.abs(map.width-credit.width)<.1 && Math.abs(map.y+map.height-credit.y)<.1, 'Attached map credit');
    if (await visible('#drive-menu')) {
      const menu = await page.locator('#drive-menu').boundingBox();
      assert.ok(street.x+street.width < menu.x, 'Street clears menu');
    }
    return boxes;
  };
  for (const [width,height] of [[320,568],[390,844],[568,260],[568,320],[700,310],[844,390],[1024,768]]) {
    const landscape = width > height && height <= 510;
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await draw(20,15);
    for (const id of ['throttle','brake','drift']) assert.ok(await visible('[data-drive='+id+']'));
    const moving = await layout(width,height,landscape);
    assert.ok(!await visible('#controls'));
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/driving-'+width+'x'+height+'.jpg'});
    if (!landscape) continue;
    await page.touchscreen.tap(width/2,height/2);
    assert.ok(!await page.locator('body.driving').count());
    assert.deepEqual(await layout(width,height,true),moving,'Reveal keeps the map and street in place');
    await draw(0,20);
    assert.deepEqual(await layout(width,height,true),moving,'Stopping keeps the map and street in place');
    assert.ok(await visible('.rate'));
    if (await visible('#drive-menu')) {
      await page.locator('#drive-menu').tap();
      assert.deepEqual(await layout(width,height,true),moving,'Opening menu keeps the map and street in place');
      const nav = await page.locator('#drive-nav').boundingBox();
      assert.ok(nav.x > moving[0].x + moving[0].width && nav.y >= moving[1].y + moving[1].height);
      await page.locator('#drive-menu').tap();
      await settle();
    }
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/stopped-'+width+'x'+height+'.jpg'});
    await page.evaluate(() => {
      const street = document.querySelector('#street');
      street.textContent = 'Boulevard René-Lévesque Ouest '.repeat(6);
    });
    await layout(width,height,true);
    assert.ok(await page.locator('#street').evaluate(el => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis'));
    if (width === 700) {
      // Asymmetric safe areas must not shift the street off the screen centre.
      await page.evaluate(() => {
        document.body.style.setProperty('--left','48px');
        document.body.style.setProperty('--right','24px');
      });
      const [map] = await layout(width,height,true);
      assert.equal(map.x,48);
      await page.evaluate(() => {
        document.body.style.removeProperty('--left');
        document.body.style.removeProperty('--right');
      });
      await page.locator('#sources').tap();
      await page.locator('#attribution').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('#attribution').waitFor({state:'hidden'});
      await page.locator('#map').tap();
      await page.locator('#map.big').waitFor();
      await settle();
      const zoomed = await page.locator('#map').boundingBox();
      assert.ok(zoomed.width > map.width && zoomed.y+zoomed.height <= height);
      await page.emulateMedia({reducedMotion:'reduce'});
      for (let i=0; i<2 && await visible('#map.big'); i++) await page.locator('#map').tap();
      assert.ok(!await visible('#map.big'));
      assert.equal(await page.locator('#map').evaluate(el => el.getAnimations().length),0);
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
    await draw(20,25);
  }
  await draw(0,30);
  await settle();
  assert.ok(await visible('#controls'));
  assert.ok(await visible('.rate'));
  assert.deepEqual(errors,[]);
  console.log('Mobile HUD passed multi-touch, overlays, portrait, landscape and stop checks.');
} finally {
  await browser.close();
}
