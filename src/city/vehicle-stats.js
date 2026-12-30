import { PARAMS } from '../params.js';

// Gameplay estimates for fictional vehicles, not manufacturer specifications.
// Acceleration and maximum braking in m/s², governed speed in km/h, mass in
// tonnes. Grip and impact resistance are relative to the ordinary sedan.
const spec = (mass, accel, topSpeed, brake, grip, sturdiness) =>
  Object.freeze({ mass, accel, topSpeed, brake, grip, sturdiness });

const fleet = {
  car:       spec(1.15, 2.4,  155, 8,   1,    1),
  taxi:      spec(1.35, 2.65, 150, 8.2, 1.02, 1.05),
  suv:       spec(1.7,  2.2,  145, 7.5, 0.94, 1.2),
  van:       spec(1.9,  1.7,  120, 7,   0.88, 1.15),
  bus:       spec(12,   1.1,   75, 5.6, 0.8,  1.65),
  plow:      spec(9,    1.05,  45, 5.5, 1.08, 1.9),
  garbage:   spec(11,   0.95,  55, 5.2, 0.8,  1.7),
  tractor:   spec(1.6,  1.6,  7.56, 3,  1.1,  1.25),
  police:    spec(1.65, 3.8,  210, 9,   1.16, 1.3),
  ambulance: spec(3.6,  2.05, 135, 7.2, 0.92, 1.25),
  fire:      spec(13,   1.65, 105, 6,   0.85, 1.8),
  hatchback: spec(1.04, 2.85, 145, 8.4, 1.08, 0.82),
  wagon:     spec(1.38, 2.35, 155, 8.1, 1.04, 1.04),
  minivan:   spec(1.78, 1.95, 140, 7.4, 0.9,  1.1),
  pickup:    spec(2.05, 2.15, 145, 7.1, 0.86, 1.35),
  crossover: spec(1.39, 2.3,  150, 7.8, 0.98, 1.12),
  delivery:  spec(1.58, 1.85, 125, 7.3, 0.91, 1.08),
};

// Physics consumes the live sliders directly. Convert launch, service brake
// and lateral recovery here only for callers comparing them with the fleet.
export function vehicleStats(name, params = {}) {
  if (name === 'player') {
    const value = key => params[key] ?? PARAMS[key][2];
    return spec(value('playerMass'), value('accelLow') / 3.6, value('topSpeed'),
      value('brake') / 3.6, value('grip') / PARAMS.grip[2], value('sturdiness'));
  }
  if (name === 'sedan') return fleet.car;
  if (!Object.hasOwn(fleet, name)) throw new RangeError(`Unknown vehicle: ${name}`);
  return fleet[name];
}

// Keep mass available to callers that only need dimensions and inertia.
export function withStats(kind) {
  const stats = vehicleStats(kind.name);
  return { ...kind, stats, mass: stats.mass };
}
