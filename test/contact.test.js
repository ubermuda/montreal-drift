import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { contact, driveCar, seatCar } from '../src/city/contact.js';
import { GRAVITY } from '../src/city/gravity.js';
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
  const air = log.filter(c => c.airborne);
  assert.ok(air.length >= 120 && air.length <= 135);
  assert.ok(air[0].vy > 9 && air[0].speed > 84);
  assert.ok(Math.max(...air.map(c => c.elevation-ground(c.x,c.z))) > 1.3);
  assert.ok(log.every(c => c.elevation >= ground(c.x,c.z)));
  const landing = log[log.indexOf(air.at(-1))+1];
  assert.ok(landing.compression > 0 && landing.compression <= .105);
  assert.ok(log.at(-1).compression < .001);
});

test('a ledge releases the car, in-air controls cannot redirect it, and the suspension settles once', () => {
  const cliff = (x,z) => z>0 ? 8 : 0;
  const log = drive(cliff,{speed:75,z:3},240,go);
  const air = log.filter(c=>c.airborne);
  assert.ok(Math.abs(air.length*STEP-Math.sqrt(16/GRAVITY)) < STEP);
  const car = { ...air[0] };
  for (const sample of air.slice(1)) {
    const prev = { ...car };
    driveCar(car,{ ...go,brake:1,steer:1,drift:true },p,cliff,STEP);
    contact(car,prev,cliff,STEP);
    assert.deepEqual(car,sample);
    assert.ok(Math.abs(car.vy-prev.vy+GRAVITY*STEP) < 1e-10);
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
