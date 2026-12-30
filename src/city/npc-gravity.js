import { GRAVITY, reboundSpeed } from './gravity.js';

export const GROUNDED = {
  y:0, py:0, vy:0, roll:0, proll:0, rolling:0,
  floor:null, pfloor:null, grade:0,
};

const flat = () => 0;
export function support(bridge, deck) {
  return bridge?.height?.(deck) ?? bridge?.street ?? flat;
}

// Resolve the landing within this tick, before the grounded friction pass.
// Sample the road normal only on touchdown, including crossfall.
function rebound(c, height, dt, rise) {
  const dx = (height(c.x+1,c.z) - height(c.x-1,c.z)) / 2;
  const dz = (height(c.x,c.z+1) - height(c.x,c.z-1)) / 2;
  const normal = Math.hypot(1,dx,dz);
  const road = dx*c.vx + dz*c.vz;
  // A deck switch, step or collision correction isn't a smooth landing.
  if (normal >= 1.2 || Math.abs(rise - road*dt) > 0.025) return;
  const closing = road - c.vy;
  if (closing <= 0) return;
  const impact = Math.sqrt(closing*closing + 2*GRAVITY*c.y);
  const lift = reboundSpeed(impact/normal)*normal;
  if (lift <= 0.15) return;

  // Keep the heading. Project onto the uphill tangent when needed to
  // pay for vertical speed, but never accelerate a vehicle downhill.
  const horizontal2 = c.vx*c.vx + c.vz*c.vz;
  const keep = horizontal2 ? Math.max(0,Math.min(1,1-road*(impact+lift)/(horizontal2+road*road))) : 1;
  c.vx *= keep;
  c.vz *= keep;
  if (c.state === 'drive') c.speed *= keep;
  const remaining = Math.max(0,dt - 2*c.y/(impact+closing));
  c.vy = road*keep + lift - GRAVITY*remaining;
  // Positive clearance keeps the body awake even for an exact end-of-tick hit.
  c.y = Math.max(Number.EPSILON,(lift - GRAVITY*remaining/2)*remaining);
  return true;
}

// The path planner supplies horizontal positions. Keep the previous contact's
// vertical speed on leaving a crest. y remains clearance for collisions, but
// the ballistic step and rendering both use absolute world height.
export function contact(c, height, dt) {
  const floor = height(c.x,c.z);
  const old = c.floor ?? (dt ? height(c.px ?? c.x,c.pz ?? c.z) : floor);
  c.pfloor = old;
  c.floor = floor;
  c.py = c.y;
  c.proll = c.roll;
  if (!dt) return;
  const rise = floor - old;
  const distance = Math.hypot(c.x-(c.px ?? c.x),c.z-(c.pz ?? c.z));
  // A vertical seam or a collision correction isn't a launch ramp.
  const grade = distance > 1e-6 && Math.abs(rise) <= distance ? rise/distance : 0;
  const next = c.y + (c.vy - GRAVITY * dt / 2) * dt - rise;
  // Tiny changes of gradient at triangle boundaries are absorbed by the tyres.
  if (next > 0 && (c.y || next > 0.14 || next > 1.2 * dt && distance > 0.1 * dt)) {
    c.y = next;
    c.vy -= GRAVITY * dt;
    c.roll += c.rolling * dt;
    return;
  }
  c.grade = grade;
  // Interpolate to the nearest upright orientation, even after a short flight.
  c.proll -= Math.round(c.proll / (2*Math.PI)) * 2*Math.PI;
  c.roll = c.rolling = 0;
  if (c.y && rebound(c,height,dt,rise)) return;
  c.vy = grade ? rise / dt : 0;
  c.y = 0;
}

export function gradePull(grade) {
  return -GRAVITY * grade / (1 + grade*grade);
}

// Locked tyres can slide across the road as well as along it. Apply downhill
// acceleration before grip so an ordinary slope cannot restart a stopped car.
export function slideDownhill(c, height, dt) {
  const dx = (height(c.x+1,c.z) - height(c.x-1,c.z)) / 2;
  const dz = (height(c.x,c.z+1) - height(c.x,c.z-1)) / 2;
  const pull = GRAVITY * dt / (1 + dx*dx + dz*dz);
  c.vx -= dx * pull;
  c.vz -= dz * pull;
}
