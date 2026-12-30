// The car. Pure functions of (state, input, params, dt): no three.js, no clock,
// no randomness, so the same inputs always give the same drive.
//
// Toronto Drift's car is not a tyre simulation. The path turns at a set rate,
// and the body swings out on top of it. This model works the same way:
//   heading  the direction the car is steering its path towards
//   travel   the direction it really moves, chasing heading at the grip rate
//   slide    how far the body is rotated beyond heading (the drift look)
// Positive angles turn left. Forward at heading 0 is -z.

export const STEP = 1 / 120;
const RAD = Math.PI / 180;
const DRIFT_MIN_KMH = 3;

export const createCar = () => ({
  x: 0, z: 0, speed: 0, // speed in km/h, negative in reverse
  elevation: 0, vy: 0, airborne: 0, pitch: 0, bank: 0, compression: 0, compressionRate: 0,
  heading: 0, travel: 0, slide: 0,
  steer: 0, engage: 0, build: 0, hand: 0, yawRate: 0,
  pushX: 0, pushZ: 0, spin: 0, // what a crash adds; step() ignores them, see city/solid.js
});

// Horizontal world metres per second, including momentum across the tyres.
// Vertical flight and collision position corrections do not move the road past us.
export function groundSpeed(car, worldScale) {
  const rolling = car.speed / 3.6 * worldScale;
  if (!car.pushX && !car.pushZ) return Math.abs(rolling);
  return Math.hypot(car.pushX - rolling * Math.sin(car.travel), car.pushZ - rolling * Math.cos(car.travel));
}

// GPS and street distances use the original map metres, even in a stretched city.
export function roadKmh(car, worldScale, mapScale = 1) {
  return groundSpeed(car, worldScale) * 3.6 / mapScale;
}

export const copyCar = (to, from) => Object.assign(to, from);

const ease = (from, to, time, dt) => to + (from - to) * Math.exp(-dt / Math.max(time, 1e-4));
const toward = (from, to, by) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** Fastest grip turn at this speed, in degrees per second. */
export function turnRate(kmh, p) {
  const v = Math.abs(kmh);
  return Math.min(v * p.turnLow, mix(p.turnSlow, p.turnFast, Math.min(1, Math.max(0, (v - 25) / 85))));
}

/** input: { throttle 0..1, brake 0..1, steer -1..1 (left positive), drift bool } */
export function step(s, input, p, dt = STEP, coast = p.coast) {
  const { throttle, brake, steer } = input;
  const v = Math.abs(s.speed);
  const steering = Math.abs(steer) > 0.12;
  const drifting = input.drift && steering && s.speed > DRIFT_MIN_KMH;

  s.steer = ease(s.steer, steer, p.steerTime, dt);
  s.engage = ease(s.engage, drifting ? 1 : 0, 0.08, dt);
  s.hand = ease(s.hand, input.drift && !steering ? 1 : 0, 0.08, dt);

  // Body slide. On the way out, part of it turns into extra rotation of the path.
  const before = s.slide;
  s.slide = ease(s.slide, p.slideAngle * RAD * s.steer * s.engage, drifting ? p.slideIn : p.slideOut, dt);
  const given = drifting ? 0 : (before - s.slide) * p.exitCatch;

  // The turn tightens as the drift builds, and only once the body has swung out.
  // Switching sides starts the build-up again.
  const building = drifting && steer * s.slide >= 0;
  s.build = building ? ease(s.build, s.engage, p.driftBuild, dt) : ease(s.build, 0, 0.1, dt);
  const grip = turnRate(s.speed, p);
  const drift = Math.min(v * p.turnLow * 1.35, p.driftTurn);
  const rate = mix(grip, Math.max(grip, drift), s.build) * RAD * s.steer * Math.sign(s.speed);
  const turn = rate * dt + given;
  s.heading += turn;
  s.yawRate = turn / dt;

  const hold = mix(p.grip, p.driftGrip, s.engage);
  s.travel = s.heading + (s.travel - s.heading) * Math.exp(-hold * dt);

  // Speed.
  if (brake > 0.02 && s.speed > 0) {
    s.speed = toward(s.speed, 0, p.brake * brake * dt);
  } else if (brake > 0.02 && throttle < 0.02) {
    s.speed = toward(s.speed, -p.reverseSpeed * brake, p.accelLow * dt);
  } else if (throttle > 0.02 && s.speed < 0) {
    s.speed = toward(s.speed, 0, p.brake * throttle * dt);
  } else if (throttle > 0.02) {
    const past = (s.speed - p.shiftSpeed) / Math.max(1, p.topSpeed - p.shiftSpeed);
    const pull = s.speed < p.shiftSpeed ? p.accelLow : p.accelHigh * Math.max(0, 1 - 0.65 * past);
    const normal = s.speed < p.topSpeed ? pull * throttle : -p.coast;
    const sliding = Math.max(-p.driftLoss, Math.min(p.accelLow * throttle, 3.2 * (p.driftSpeed * throttle - s.speed)));
    s.speed += mix(normal, sliding, smooth(0.12, 0.5, s.build)) * dt * (1 - s.hand);
  } else {
    s.speed = toward(s.speed, 0, coast * (1 + 0.4 * s.engage) * (1 - s.hand) * dt);
  }
  if (s.hand > 0.01) s.speed = toward(s.speed, 0, p.handbrake * s.hand * dt);

  const metres = (s.speed / 3.6) * p.worldScale * dt;
  s.x -= Math.sin(s.travel) * metres;
  s.z -= Math.cos(s.travel) * metres;
  return s;
}

/** Keep the car inside a square lot: slide along the edge and lose speed. */
export function keepInside(s, half) {
  const cx = Math.min(half, Math.max(-half, s.x));
  const cz = Math.min(half, Math.max(-half, s.z));
  if (cx !== s.x || cz !== s.z) {
    s.x = cx; s.z = cz;
    s.speed *= 0.97;
  }
}
