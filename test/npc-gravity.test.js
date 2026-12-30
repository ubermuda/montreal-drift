import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D } from 'three';
import { createCar, STEP } from '../src/physics.js';
import { createTraffic } from '../src/city/traffic.js';
import { createBody, createSolids } from '../src/city/solid.js';
import { GRAVITY, reboundSpeed } from '../src/city/gravity.js';
import { PROP } from '../src/city/format.js';
import { tumble } from '../src/city/npc.js';

const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-6, a+' vs '+b);
const bridgeAt = height => ({
  height, trafficDeck:() => 0, spawn:() => 0, raised:() => false, separated:() => false,
});
const away = { ...createCar(), x:100, z:100 };
const street = { junctions:[], roads:[{
  name:'Test', kind:'secondary', from:-1, to:-1, line:[-800,0,800,0], lanes:[[1,2]],
}] };

for (const scale of [0.5,1,3]) {
  test('traffic clears a crest without throttle or steering in flight at scale '+scale, () => {
    let crest = Infinity;
    const bridge = bridgeAt(() => x => 0.35*Math.min(crest,x));
    const solids = createSolids(scale,bridge);
    const traffic = createTraffic(street,solids,{scale,bridge});
    traffic.reset(away,1);
    const [c] = traffic.cars;
    c.speed = 16;
    crest = c.x + 1;
    let peak = 0, launch, rebounds = 0;
    for (let i=0; i<240; i++) {
      traffic.step(away,STEP,1);
      solids.move(away,away,STEP);
      assert.equal(c.state,'drive');
      if (c.y) {
        if (launch) {
          near(c.vx,launch.vx);
          near(c.speed,launch.speed);
          if (c.vy > launch.vy) {
            assert.ok(launch.vy < -3.5 && c.vy > 0 && c.vy <= 1.8);
            rebounds++;
          } else near(c.vy,launch.vy - GRAVITY*STEP);
        }
        launch = { vx:c.vx, speed:c.speed, vy:c.vy };
      }
      peak = Math.max(peak,c.y);
    }
    assert.equal(rebounds,1);
    assert.ok(peak > 0.4 && peak < 2, 'peak '+peak);
    assert.equal(c.y,0);
    near(c.floor,0.35*crest);
    assert.ok(!solids.moving(c));
    traffic.reset(away,1);
    assert.deepEqual(traffic.cars.map(o => [o.y,o.py,o.vy]),[[0,0,0]]);
  });

  test('a lower road never follows an overhead deck and a falling body retains altitude at scale '+scale, () => {
    const bridge = bridgeAt(deck => deck ? () => 8*scale : () => 0);
    const solids = createSolids(scale,bridge);
    const c = Object.assign(createBody(2,1,1), {deck:1});
    solids.join(c);
    c.deck = 0;
    for (let i=1;i<=60;i++) {
      solids.join(c,STEP);
      const t = i*STEP;
      near(c.y,8*scale-9.81*t*t/2);
      near(c.vy,-9.81*t);
    }
    const o = new Object3D();
    tumble(o,c,0.5,1/scale);
    near(o.position.y,(c.py+c.y)/(2*scale));
    for (let i=0;i<300;i++) solids.join(c,STEP);
    assert.deepEqual([c.floor,c.y,c.py,c.vy,c.roll],[0,0,0,0,0]);
  });
}

function lot(grade = 0, scale = 1) {
  const bridge = bridgeAt(() => (x,z) => z*grade);
  const solids = createSolids(scale,bridge);
  const tile = solids.addTile({ ringSizes:[], corners:[], streets:[],
    props:[{ type:PROP.CAR, turn:Math.PI/2, x:0, z:0, variant:0, scale:1 }] },0,0);
  const [c] = tile.parked;
  const player = { ...createCar(), speed:90, z:4*scale+4 };
  return {solids,c,player,tile};
}

function ram({solids,player,c}, fire) {
  for (let i=0;i<120 && !solids.moving(c);i++) {
    const from = {...player};
    player.z -= player.speed*STEP/3.6;
    solids.move(player,from,STEP,1,fire);
  }
}

test('a sliding parked car travels farther downhill and sleeps on locked wheels', () => {
  function distance(grade) {
    const w = lot(grade);
    ram(w,false);
    const {c,solids} = w;
    assert.ok(solids.moving(c));
    for (let i=0;i<1200;i++) solids.move(away,away,STEP);
    assert.ok(!solids.moving(c));
    assert.equal(c.y,0);
    return -c.z;
  }
  const flat = distance(0);
  assert.ok(distance(0.14) > flat && flat > distance(-0.14));
});

test('tosses clear another car, fall in world space, and reset or unload midair', () => {
  for (const scale of [0.5,1,3]) {
    const w = lot(0.05,scale);
    const {c,solids,tile} = w;
    ram(w,true);
    assert.ok(c.y && c.rolling);
    const start = c.y + c.z*0.05, up = c.vy;
    for (let i=1;i<=48;i++) {
      solids.move(away,away,STEP);
      const t = i*STEP;
      near(c.floor+c.y,start+up*t-9.81*t*t/2);
    }
    assert.ok(c.y>1.45);
    const below = { ...createCar(), x:c.x, z:c.z+1 };
    solids.move(below,below,STEP);
    assert.equal(solids.blow(),0);
    solids.reset();
    assert.deepEqual([c.x,c.z,c.vy,c.y,c.py,c.roll,c.rolling,c.floor],[0,0,0,0,0,0,0,null]);
    assert.ok(!solids.moving(c));
    w.player = { ...createCar(), speed:90, z:4*scale+4 };
    ram(w,true);
    assert.ok(c.y);
    solids.removeTile(tile);
    assert.ok(!solids.moving(c) && !solids.shoved.has(c));
  }
});

test('struck traffic keeps falling until contact before recovery or permanent wreck', () => {
  for (const [speed,state] of [[17,'hit'],[110,'wreck']]) {
    const bridge = bridgeAt(() => () => 5);
    const solids = createSolids(1,bridge);
    const traffic = createTraffic(street,solids,{bridge});
    traffic.reset(away,1);
    const [c] = traffic.cars;
    const player = { ...createCar(), x:c.x-4.5, z:c.z, heading:-Math.PI/2, travel:-Math.PI/2, speed };
    for (let i=0;i<120 && !solids.moving(c);i++) {
      const old = {...player};
      player.x += speed*STEP/3.6;
      solids.move(player,old,STEP);
    }
    assert.ok(solids.moving(c));
    c.y = 2; // isolate the airborne handoff after the impulse
    const vx = c.vx;
    for (let i=0;i<60;i++) {
      traffic.step(away,STEP,1);
      solids.move(away,away,STEP);
      assert.equal(c.state,state);
      assert.ok(solids.moving(c));
      near(c.vx,vx);
      near(c.y,2-9.81*((i+1)*STEP)**2/2);
    }
    let bounced = false;
    for (let i=0;i<460;i++) {
      traffic.step(away,STEP,1);
      solids.move(away,away,STEP);
      if (c.vy > 0) {
        bounced = true;
        assert.ok(c.y > 0 && solids.moving(c));
        assert.equal(c.state,state);
      }
    }
    assert.ok(bounced);
    assert.equal(c.y,0);
    assert.equal(c.state,state==='hit' ? 'drive' : 'wreck');
  }
});

test('an airborne player clears a parked body but still strikes it at bumper height', () => {
  for (const elevation of [3,0.3]) {
    const w = lot();
    Object.assign(w.player,{airborne:true,elevation});
    ram(w,false);
    assert.equal(w.solids.moving(w.c),elevation < 1);
  }
});

test('a tossed parked car rebounds once upright, then stays on the ground', () => {
  const w = lot();
  ram(w,true);
  const {c,solids} = w;
  let rebounds = 0;
  for (let i=0; i<600; i++) {
    const before = c.vy;
    solids.move(away,away,STEP);
    if (before < 0 && c.vy > 0) {
      rebounds++;
      assert.ok(c.vy <= 1.8 && solids.moving(c));
      assert.deepEqual([c.roll,c.rolling],[0,0]);
    }
  }
  assert.equal(rebounds,1);
  assert.deepEqual([c.y,c.vy,c.py],[0,0,0]);
});

test('rebound uses normal impact and cannot add energy uphill or downhill', () => {
  for (const slope of [-0.35,0,0.35]) {
    for (const impact of [1,3.5,5,12,35]) {
      const ground = x => slope*x;
      const solids = createSolids(1,bridgeAt(() => ground));
      const c = Object.assign(createBody(2,1,1),{ vx:18, deck:0 });
      solids.join(c);
      // Arrange touchdown halfway through the tick, with known normal speed.
      const half = STEP/2, normal = Math.hypot(1,slope);
      const closing = normal*impact;
      c.y = (closing-GRAVITY*half/2)*half;
      c.vy = slope*c.vx-closing+GRAVITY*half;
      const energy = () => (c.vx**2 + c.vy**2)/2 + GRAVITY*(ground(c.x)+c.y);
      const before = energy();
      c.px = c.x;
      c.x += c.vx*STEP;
      solids.join(c,STEP);
      if (impact <= 3.5) {
        assert.equal(c.y,0);
        near(c.vy,slope*c.vx);
        continue;
      }
      assert.ok(c.y > 0 && c.vx <= 18);
      near((c.vy+GRAVITY*half-slope*c.vx)/normal,reboundSpeed(impact));
      assert.ok(energy() <= before+1e-8);
    }
  }
});
