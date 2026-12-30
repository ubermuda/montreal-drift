import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { contact, driveCar, seatCar } from '../src/city/contact.js';
import { GRAVITY, reboundSpeed } from '../src/city/gravity.js';
import { terrain } from '../src/city/elevation.js';
import { createCar, copyCar, STEP } from '../src/physics.js';
import { createLoop } from '../src/loop.js';
import { defaults } from '../src/params.js';

const idle = { throttle:0, brake:0, steer:0, drift:false };
const go = { ...idle, throttle:1 };
const p = defaults();
const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));

function drive(height, start, count, input = go, params = p, fps = 60) {
  const car = { ...createCar(), deck:0, ...start }, previous = createCar();
  seatCar(car,height,params.worldScale);
  const loop = createLoop(STEP), log = [];
  while (log.length < count) loop.advance(1/fps, () => {
    if (log.length >= count) return;
    copyCar(previous,car);
    driveCar(car,input,params,height,STEP);
    contact(car,previous,height,STEP,params.worldScale);
    log.push({ ...car });
  });
  return log;
}

test('gravity rolls downhill in either direction, handbrake holds and flat ground stays still', () => {
  for (const sign of [-1,1]) {
    const hill = (x,z) => sign*z*.14;
    const rolling = drive(hill,{},240,idle).at(-1);
    assert.ok(rolling.speed*sign > 5 && rolling.z*sign < -1);
    assert.equal(drive(hill,{},120,{...idle,drift:true}).at(-1).speed,0);
  }
  assert.equal(drive(()=>0,{},120,idle).at(-1).speed,0);
  const start = { speed:45 };
  const free = { ...p, coast:0 };
  for (const worldScale of [.5,1,2]) {
    const car = drive((x,z)=>z*.1,start,120,idle,{...free,worldScale}).at(-1);
    assert.ok(Math.abs((car.speed-start.speed)*worldScale/3.6-GRAVITY*.1/1.01)<1e-9);
  }
});

test('Mount Royal uphill takeoff and landing are identical at 30, 60 and 144 fps', () => {
  const start = { x:-1550,z:-1090,heading:Math.PI,travel:Math.PI };
  const log = drive(ground,start,1110);
  for (const fps of [30,144]) assert.deepEqual(drive(ground,start,1110,go,p,fps),log);
  const touchdown = log.findIndex(c => c.compression > 0);
  const air = log.slice(0,touchdown).filter(c => c.airborne);
  assert.ok(air.length >= 120 && air.length <= 135);
  assert.ok(air[0].vy > 9 && air[0].speed > 84);
  assert.ok(Math.max(...air.map(c => c.elevation-ground(c.x,c.z))) > 1.3);
  assert.ok(log.every(c => c.elevation >= ground(c.x,c.z)));
  const landing = log[log.indexOf(air.at(-1))+1];
  assert.ok(landing.compression > 0 && landing.compression <= .105);
  const rebound = log.slice(touchdown);
  const peak = Math.max(...rebound.map(c => c.elevation-ground(c.x,c.z)));
  assert.ok(peak > .035 && peak < .05);
  assert.equal(rebound.filter(c => c.airborne).length,21);
  assert.ok(Math.abs(log.at(-1).compression) < .001);
});

test('a ledge releases the car, in-air controls cannot redirect it, and the suspension settles once', () => {
  const cliff = (x,z) => z>0 ? 8 : 0;
  const log = drive(cliff,{speed:75,z:3},240,go);
  const touchdown = log.findIndex(c => c.compression > 0);
  const air = log.slice(0,touchdown).filter(c => c.airborne);
  assert.ok(Math.abs(air.length*STEP-Math.sqrt(16/GRAVITY)) < STEP);
  const car = { ...air[0] };
  const settled = log.findIndex((c,i) => i>touchdown && !c.airborne);
  assert.ok(settled > touchdown);
  for (const sample of log.slice(log.indexOf(air[0])+1,settled)) {
    const prev = { ...car };
    driveCar(car,{ ...go,brake:1,steer:1,drift:true },p,cliff,STEP);
    contact(car,prev,cliff,STEP);
    assert.deepEqual(car,sample);
    if (sample === log[touchdown]) assert.ok(Math.abs(Math.sqrt(car.vy**2+2*GRAVITY*car.elevation)-1.8)<1e-9);
    else assert.ok(Math.abs(car.vy-prev.vy+GRAVITY*STEP) < 1e-10);
  }
  assert.equal(log.at(-1).elevation,0);
  copyCar(car,{...createCar(),deck:1});
  assert.equal(car.elevation,0);
  assert.equal(car.airborne,0);
  assert.equal(car.vy,0);
  seatCar(car,()=>37);
  assert.equal(car.elevation,37);
});

test('no jump from shallow seams, a step up, deck changes or horizontal corrections', () => {
  for (const height of [(x,z)=>Math.min(0,z*.012), (x,z)=>z>0?0:.16]) {
    const log = drive(height,{z:10,speed:155},100,go);
    assert.ok(log.every(c=>!c.airborne));
  }
  const old = { ...createCar(),deck:1,elevation:20,speed:120,vy:8 };
  const car = {...old,deck:0,z:-.25};
  contact(car,old,()=>19.7,STEP);
  assert.equal(car.airborne,0);
  assert.equal(car.vy,0);
  contact(car,{...car,z:30},(x,z)=>19.7-.3*z,STEP);
  assert.equal(car.vy,0);
});

test('sweep catches a narrow ridge between airborne step endpoints', () => {
  const old = {...createCar(),speed:216,airborne:1,elevation:1};
  const car = {...old,z:-.5};
  contact(car,old,(x,z)=>Math.max(0,1-4*Math.abs(z+.25)),STEP);
  assert.equal(car.z,-.25);
  assert.equal(car.elevation,1);
  assert.equal(car.airborne,0);
});

test('a real drop beyond a deck end keeps world height instead of snapping to the lower road', () => {
  const old = { ...createCar(), deck:1, elevation:20, speed:108 };
  const car = { ...old, deck:0, z:-.25 };
  contact(car,old,()=>12,STEP);
  assert.equal(car.airborne,1);
  assert.equal(car.elevation,20-.5*GRAVITY*STEP*STEP);
  assert.equal(car.vy,-GRAVITY*STEP);
});

function drop(height) {
  const car = { ...createCar(), deck:0, elevation:height, airborne:1 };
  const log = [];
  for (let i=0; i<500; i++) {
    const old = { ...car };
    driveCar(car,idle,p,()=>0,STEP);
    contact(car,old,()=>0,STEP);
    log.push({ ...car });
  }
  return log.slice(log.findIndex(c => c.compression > 0));
}

test('soft landings compress and extend while tyres stay planted, hard impacts lift once and settle', () => {
  for (const h of [.1,1,8]) {
    const log = drop(h);
    const high = Math.max(...log.map(c=>c.elevation));
    const compression = Math.max(...log.map(c=>c.compression));
    const extension = Math.min(...log.map(c=>c.compression));
    assert.ok(compression > 0 && compression <= .105);
    assert.ok(extension < 0 && -extension < compression*.25);
    if (h === .1) assert.equal(high,0);
    else assert.ok(high > 0 && high < Math.min(.17,h*.04));
    const down = log.findIndex(c=>!c.airborne);
    assert.ok(down >= 0 && down < 47);
    assert.ok(log.slice(down).every(c=>!c.airborne && c.elevation === 0 && c.speed === 0));
    assert.equal(log.at(-1).compression,0);
    assert.equal(log.at(-1).compressionRate,0);
  }
});

test('normal impact includes uphill, downhill and cross slope, without adding kinetic energy', () => {
  for (const g of [-.3,0,.3]) for (const cross of [0,.25]) for (const scale of [.5,1,2]) {
    const height = (x,z) => g*x + cross*z;
    const vx = 20, vy = -7;
    const old = { ...createCar(), deck:0, speed:vx*3.6/scale, travel:-Math.PI/2, vy, airborne:1, elevation:.001 };
    const car = { ...old, x:vx*STEP };
    contact(car,old,height,STEP,scale);
    const normal = Math.hypot(1,g,cross);
    const impact = Math.sqrt((g*vx-vy)**2+2*GRAVITY*old.elevation) / normal;
    const after = car.speed*scale/3.6;
    const gap = car.elevation-height(car.x,car.z);
    const lift = Math.sqrt((car.vy-g*after)**2+2*GRAVITY*gap);
    assert.ok(Math.abs(lift/normal - reboundSpeed(impact)) < 1e-9);
    assert.ok(after <= vx && after >= 0);
    assert.ok(Math.hypot(after,car.vy) < Math.hypot(vx,vy));
    assert.equal(car.airborne,g < 0 ? 0 : 1);
  }
});

test('reseating clears the spring and a deck handoff cannot trigger restitution', () => {
  const car = drop(8)[2];
  assert.ok(car.airborne && car.compression && car.compressionRate);
  seatCar(car,()=>23);
  assert.deepEqual([car.elevation,car.airborne,car.compression,car.compressionRate,car.vy],[23,0,0,0,0]);
  const old = { ...car, airborne:1, vy:-12, deck:1 };
  contact(car,old,()=>23,STEP);
  assert.equal(car.airborne,0);
  assert.equal(car.vy,0);
});

test('the clear Mount Royal line gives one small hop after the main flight', () => {
  const log = drive(ground,{x:-1548,z:-1090,heading:Math.PI,travel:Math.PI},1115);
  const touch = log.findIndex(c=>c.compression > 0);
  const rebound = log.slice(touch);
  const clearance = Math.max(...rebound.map(c=>c.elevation-ground(c.x,c.z)));
  assert.ok(clearance > .031 && clearance < .034);
  assert.equal(rebound.filter(c=>c.airborne).length,19);
  assert.equal(rebound.at(-1).compressionRate,0);
  assert.equal(rebound.at(-1).compression,0);
});

test('small humps, sharp lips and short dips keep the tyres engaged at speed', () => {
  for (const height of [
    (x,z)=>.18*Math.max(0,1-Math.abs(z)/3),
    (x,z)=>z>0 ? .18 : 0,
    (x,z)=>Math.abs(z)<.35 ? -.32 : 0,
  ]) {
    for (const speed of [60,120,160]) {
      const log = drive(height,{speed,z:7},130,go);
      assert.ok(log.at(-1).z < -4);
      assert.ok(log.every(c=>!c.airborne && !c.compression && c.elevation===height(c.x,c.z)));
    }
  }
});

test('Voie Camillien-Houde stays steerable through the shallow crest in both directions', () => {
  for (const [x,z,heading] of [[-1642,-632.2,2.562400394763002],[-1678.9,-569.4,-.5796883582457106]]) {
    const start = {x,z,heading,travel:heading,speed:120};
    const log = drive(ground,start,230);
    assert.ok(log.every(c=>!c.airborne && !c.compression));
    assert.ok((x+1650)*(log.at(-1).x+1650)<0);
    const car = { ...log.find(c=>(x+1650)*(c.x+1650)<0) };
    const before = car.speed;
    driveCar(car,{...idle,steer:1,brake:1},p,ground,STEP);
    assert.ok(car.steer>0 && car.speed<before);
  }
});

test('a sustained ramp still launches from the approach tangent at road speed', () => {
  const ramp = (x,z)=>Math.max(-2,Math.min(0,-z*.16));
  const log = drive(ramp,{speed:80,z:10},210,go);
  const air = log.filter(c=>c.airborne);
  assert.ok(air.length>70);
  assert.ok(air[0].vy>3);
  assert.ok(Math.max(...air.map(c=>c.elevation))>.5);
  assert.equal(log.at(-1).airborne,0);
});
