// SI units. Flight is in world space, even when the ground drops away.
// Friction and restitution below are estimates for loose objects on packed snow.
import { GRAVITY } from './gravity.js';
const flat = () => 0;

// Retain the launch layer without following the car to another street.
// The driving height functions extend deck profiles beyond their edges.
export function debrisSurface(bridge, scale, deck) {
  if (!bridge) return flat;
  const height = bridge.height?.(deck) ?? bridge.street ?? flat;
  if (deck === 0 || !bridge.onDeck || !bridge.terrain) return height;
  return (x,z) => bridge.onDeck(x/scale,z/scale) ? height(x,z) : bridge.terrain(x,z);
}

// One fixed physics tick. y is altitude, not clearance. Return whether the
// object is supported (including a sliding contact but excluding rebounds).
export function advanceDebris(o, dt, radius, bounce, friction, indoors) {
  const x = o.x + o.vx*dt, z = o.z + o.vz*dt;
  if (indoors?.(x,z)) {
    o.vx *= -bounce; o.vz *= -bounce;
  } else {
    o.x = x; o.z = z;
  }
  o.y += (o.vy - GRAVITY*dt/2)*dt;
  o.vy -= GRAVITY*dt;
  const floor = o.surface(o.x,o.z) + radius;
  if (o.y > floor + 1e-6) return false;
  o.y = floor;

  // Sample a local normal only on contact. Clamp abrupt steps at deck edges
  // so a drop to the road below cannot act like a near-vertical launch ramp.
  const slope = d => Math.max(-1,Math.min(1,d));
  const dx = slope(o.surface(o.x-.5,o.z) - o.surface(o.x+.5,o.z));
  const dz = slope(o.surface(o.x,o.z-.5) - o.surface(o.x,o.z+.5));
  const ny = 1/Math.hypot(dx,1,dz), nx = dx*ny, nz = dz*ny;
  const impact = Math.max(0,-(nx*o.vx + ny*o.vy + nz*o.vz));
  o.vx += nx*impact; o.vy += ny*impact; o.vz += nz*impact;
  const speed = Math.hypot(o.vx,o.vy,o.vz);
  const keep = speed ? Math.max(0, 1-friction*impact/speed) : 0;
  const rebound = impact > 1.25 ? bounce*impact : 0;
  o.vx = o.vx*keep + nx*rebound;
  o.vy = o.vy*keep + ny*rebound;
  o.vz = o.vz*keep + nz*rebound;
  return rebound === 0;
}

// Resting tilt measured from vertical. Sample along the fallen object, not
// just at the stump. A ridge partway along can support a long pole.
export function restingAngle(o, dirX, dirZ, length, flatAngle) {
  const y = o.surface(o.x,o.z);
  let grade = -1;
  for (const part of [.33,.67,1]) {
    const r = length*part;
    grade = Math.max(grade, (o.surface(o.x+dirX*r,o.z+dirZ*r)-y)/r);
  }
  return flatAngle - Math.atan(Math.min(1,grade));
}
