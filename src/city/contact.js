// Player suspension and flight. The horizontal arcade model still owns the tyres.
import { groundSpeed, step } from '../physics.js';
import { gradeForce, travelGrade } from './elevation.js';
import { GRAVITY, reboundSpeed } from './gravity.js';

const AXLE = 1.3;
const limit = (v, bound) => Math.max(-bound, Math.min(bound, v));
const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

function attitude(car, height) {
  const yaw = car.heading + car.slide, s = Math.sin(yaw), c = Math.cos(yaw);
  const slope = (dx, dz, r) => (height(car.x + dx*r, car.z + dz*r) - height(car.x - dx*r, car.z - dz*r)) / (2*r);
  car.pitch = -Math.atan(limit(slope(s,c,AXLE), .65));
  car.bank = Math.atan(limit(slope(c,-s,.8), .5));
}

// Seed both restart and GPS from the destination deck before copying the pose.
export function seatCar(car, height, worldScale = 1) {
  car.elevation = height(car.x, car.z);
  car.airborne = car.compression = car.compressionRate = 0;
  car.vy = travelGrade(car, height) * car.speed / 3.6 * worldScale;
  attitude(car, height);
}

export function driveCar(car, input, params, height, dt) {
  if (car.airborne) {
    const distance = car.speed / 3.6 * params.worldScale * dt;
    car.x -= Math.sin(car.travel) * distance;
    car.z -= Math.cos(car.travel) * distance;
    car.yawRate = 0;
    return;
  }

  const idle = input.throttle <= .02 && input.brake <= .02 && !input.drift && car.hand < .01;
  // Arcade coast is strong enough to stop even on a cliff. At low downhill
  // speeds blend to rolling resistance instead, preserving flat-lot coasting.
  const grade = idle ? travelGrade(car,height) : 0;
  const rolling = idle && Math.abs(grade) > .018 && car.speed * grade <= 0;
  const coast = rolling ? Math.min(params.coast, .5 / params.worldScale + params.coast * (car.speed / 50) ** 2) : params.coast;
  step(car, input, params, dt, coast);
  gradeForce(car, height, dt, params.worldScale, rolling);
}

// Sprung body motion relative to the tyre plane. Semi-implicit Euler at
// 120 Hz, 2.9 Hz natural frequency and 0.5 damping ratio (game estimates).
// The visual spring never pushes the wheels or feeds back into road speed.
function suspend(car, dt, impact = 0) {
  if (!impact && !car.compression && !car.compressionRate) return;
  const rate = car.compressionRate + Math.min(3.45, .62 * impact);
  car.compressionRate = rate - (324 * car.compression + 18 * rate) * dt;
  const next = car.compression + car.compressionRate * dt;
  car.compression = Math.max(-.04, Math.min(.105, next));
  if (car.compression !== next) car.compressionRate = 0;
  if (Math.abs(car.compression) < .0001 && Math.abs(car.compressionRate) < .002) {
    car.compression = car.compressionRate = 0;
  }
}

// h(x,z) has upward normal (-hx,1,-hz) / length. Work in the frame
// moving along the support so even an ascending car can hit an uphill road.
function land(car, old, height, dt, worldScale, stable) {
  const velocity = car.speed / 3.6 * worldScale;
  const { x, z } = car;
  const hx = (height(x+AXLE,z) - height(x-AXLE,z)) / (2*AXLE);
  const hz = (height(x,z+AXLE) - height(x,z-AXLE)) / (2*AXLE);
  const normal = Math.hypot(1, hx, hz);
  const vx = car.pushX - velocity * Math.sin(car.travel);
  const vz = car.pushZ - velocity * Math.cos(car.travel);
  const rise = vx*hx + vz*hz;
  const previousFloor = height(old.x, old.z);
  const clearance = Math.max(0, old.elevation - previousFloor);
  const closing = rise - old.vy;
  // Solve clearance - closing*t - g*t²/2 = 0 on the local plane.
  // Use only the part of the tick before impact to set rebound energy.
  const valid = stable && normal < 1.2 && Math.abs(car.elevation - previousFloor - rise*dt) <= .025;
  const downward = valid && closing > 0
    ? Math.sqrt(closing*closing + 2*GRAVITY*clearance)
    : Math.max(0, closing + GRAVITY*dt);
  const impact = downward / normal;
  suspend(car, dt, impact);

  // Keep the arcade heading. Project onto the road in the direction of
  // motion and cap the result at the incoming horizontal speed less losses.
  // Carry the same fraction of collision momentum as of engine speed.
  const horizontal2 = vx*vx + vz*vz;
  // Ignore millimetre-scale hops that would toggle the contact state.
  const rebound = valid && closing > 0 ? reboundSpeed(impact) * normal : 0;
  const lift = rebound > .15 ? rebound : 0;
  const projection = horizontal2 ? 1 - rise * (downward + lift) / (horizontal2 + rise*rise) : 1;
  const loss = 1 - Math.min(.24, impact * .009);
  const keep = valid ? Math.max(0, Math.min(loss, projection)) : loss;
  car.speed *= keep;
  car.pushX *= keep;
  car.pushZ *= keep;
  if (valid) car.vy = rise * keep;
  if (lift) {
    const remaining = Math.max(0, dt - 2*clearance/(downward + closing));
    car.elevation += (lift - .5*GRAVITY*remaining)*remaining;
    car.vy += lift - GRAVITY*remaining;
    car.airborne = 1;
  }
}

// Call AFTER wall resolution and bridge.follow, on the selected road only.
export function contact(car, old, height, dt, worldScale = 1) {
  const dx = car.x-old.x, dz = car.z-old.z, distance = Math.hypot(dx,dz);
  const speed = groundSpeed(car, worldScale);
  const corrected = distance > speed*dt + .025;
  let floor = height(car.x, car.z);
  const vy = old.vy, y = old.elevation + (vy - .5*GRAVITY*dt)*dt;
  const gap = y-floor;
  const same = car.deck === old.deck;
  const slopeSpeed = (floor-old.elevation)/dt;
  // Ramp handoffs can differ by a few centimetres. A real drop off the
  // end of a span still needs the flight solver even when the deck changes.
  let flying = !!old.airborne || (!same && gap > 1 && old.deck > 0);
  if (!flying && gap > 0 && same && !corrected && speed > .1) {
    // A full ledge releases immediately. For smaller changes require
    // sustained separation, so a single low sample cannot take steering away.
    flying = gap > 1;
    // Short road decks use straight profile sections meeting at a sharp
    // crown. Absorb the extra closing-rate change on ordinary deck grades.
    const crown = car.deck > 0 && Math.max(Math.abs(vy),Math.abs(slopeSpeed)) <= .14*speed;
    if (!flying && vy-slopeSpeed > (crown ? 4 : 2.2)) {
      const horizon = .12;
      const ax = dx*horizon/dt, az = dz*horizon/dt;
      const ahead = height(car.x+ax, car.z+az);
      const clearance = y + (vy-GRAVITY*dt-.5*GRAVITY*horizon)*horizon - ahead;
      if (clearance > .20) {
        // A low hump can briefly give a steep tangent at speed. Require
        // real relief on at least one side before using that tangent.
        const behind = height(old.x-ax, old.z-az);
        flying = old.elevation - Math.min(behind,ahead) > .20;
      }
    }
  }
  if (flying && gap > 0) {
    // Sweep short spans as well as the endpoint, including narrow ridges.
    const count = Math.ceil(distance/.25);
    for (let i=1; i<count; i++) {
      const u = i/count, t = dt*u;
      if (old.elevation + (vy-.5*GRAVITY*t)*t <= height(old.x+u*dx,old.z+u*dz)) {
        car.x = old.x + u*dx;
        car.z = old.z + u*dz;
        floor = height(car.x,car.z);
        flying = false;
        break;
      }
    }
    if (flying) {
      suspend(car, dt);
      car.airborne = 1;
      car.elevation = y;
      car.vy = vy - GRAVITY*dt;
      const bodySpeed = Math.cos(car.heading+car.slide-car.travel)*Math.sign(car.speed);
      const pitch = bodySpeed * limit(Math.atan2(car.vy,Math.max(8,speed)),.42);
      car.pitch = approach(old.pitch,pitch,3,dt);
      car.bank = approach(old.bank,0,2,dt);
      return;
    }
  }

  car.airborne = 0;
  car.elevation = floor;
  attitude(car,height);
  // Incoming tangent measured over a wheelbase. A step, a deck change
  // or a collision correction must never become a springboard.
  const run = 2*AXLE;
  const behind = distance > 0 ? height(car.x-dx*run/distance,car.z-dz*run/distance) : floor;
  const middle = distance > 0 ? height(car.x-dx*AXLE/distance,car.z-dz*AXLE/distance) : floor;
  // Both halves must support a climb. A single raised edge cannot impart
  // several metres per second of upward velocity to a level approach.
  const recent = (floor - middle) / AXLE, approachGrade = (middle - behind) / AXLE;
  const tangent = recent * approachGrade > 0 ? limit(recent, Math.abs(approachGrade)) : 0;
  car.vy = same && !corrected && Math.abs(tangent) < .65 ? limit(tangent * Math.min(speed,distance/dt), 25) : 0;
  if (old.airborne) {
    const stable = same && !corrected && Math.abs(recent - approachGrade) < .1;
    land(car, old, height, dt, worldScale, stable);
  } else suspend(car, dt);
}
