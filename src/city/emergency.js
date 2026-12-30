import { withStats } from './vehicle-stats.js';
// Dimensions in metres, matching the bodies in emergency-models.js.
export const EMERGENCY = [
  withStats({ name: 'police', hl: 2.4, hw: 0.99, axle: 1.5, often: 0.018, lamps: [0.86, 0.72], bar: [-0.3, 1.88, 0.54] }),
  withStats({ name: 'ambulance', hl: 3.15, hw: 1.1, axle: 2, often: 0.012, lamps: [1, 0.82], bar: [0.73, 2.83, 0.83], rear: [-3.12, 2.53, 0.72] }),
  withStats({ name: 'fire', hl: 3.95, hw: 1.19, axle: 2.45, roads: ['primary', 'secondary', 'tertiary', 'trunk'], often: 0.008, lamps: [1, 0.91], bar: [3.58, 3.03, 0.86], rear: [-3.9, 2.54, 0.86] }),
];

// One short call at a time. Use simulation time and a separate sequence so
// changing a siren setting never rerolls the rest of the traffic.
export function createDispatch(seed) {
  let active = null, remaining = 0, wait = 12, sequence = seed >>> 0;
  const random = () => (sequence = (Math.imul(sequence, 1664525) + 1013904223) >>> 0) / 4294967296;
  function reset() {
    if (active) active.responding = false;
    active = null;
    wait = 12 + 14 * random();
  }
  return {
    reset,
    step(cars, kinds, dt, rate = 1) {
      if (rate <= 0) {
        if (active) reset();
        return null;
      }
      if (active) {
        remaining -= dt;
        if (remaining <= 0 || active.state !== 'drive' || !cars.includes(active)) {
          reset();
          wait += 25;
        }
      } else if ((wait -= dt * rate) <= 0) {
        const available = cars.filter(c => kinds[c.kind].bar && c.state === 'drive' && c.speed > 3);
        if (available.length) {
          active = available[Math.floor(random() * available.length)];
          active.responding = true;
          remaining = 10 + random() * 6;
        } else wait = 3;
      }
      return active;
    },
  };
}

// Never stop in a crossing, block the responding lane or move into another
// lane. Brake on adjacent approaches. Conflicting traffic waits at its own
// stop line only while the responder can use the junction.
export function yieldSpeed(car, unit, bridge) {
  if (!unit || car === unit || car.granted || car.path.turn || car.holds.length ||
      car.path === unit.path || unit.route.includes(car.path) || bridge?.separated(car, unit)) return Infinity;
  const dx = unit.x - car.x, dz = unit.z - car.z;
  if (dx * dx + dz * dz > 45 ** 2) return Infinity;
  const junction = car.path.junction;
  if (junction && junction === unit.path.junction && (unit.granted || unit.path.turn || unit.ready)) return 0;
  // Parallel or oncoming, on the same stretch of road. Let drivers ahead
  // clear the emergency lane, including turns that lead into it.
  if (car.path.road !== unit.path.road || Math.abs(dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw)) > 9) return Infinity;
  return 4;
}
