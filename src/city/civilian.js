import { withStats } from './vehicle-stats.js';
// Estimated half-extents, half-wheelbase and mass in the traffic simulation.
// Append only. The order here follows every pre-existing traffic kind.
export const CIVILIANS = [
  withStats({ name: 'hatchback', hl: 1.92, hw: 0.86, axle: 1.24 }),
  withStats({ name: 'wagon', hl: 2.34, hw: 0.91, axle: 1.4 }),
  withStats({ name: 'minivan', hl: 2.53, hw: 0.98, axle: 1.52 }),
  withStats({ name: 'pickup', hl: 2.7, hw: 1, axle: 1.67 }),
  withStats({ name: 'crossover', hl: 2.17, hw: 0.92, axle: 1.34 }),
  withStats({ name: 'delivery', hl: 2.24, hw: 0.93, axle: 1.36 }),
];

const [hatchback, wagon, minivan, pickup, crossover, delivery] = CIVILIANS;

// Split existing civilian rolls without changing the intervals reserved for
// service vehicles. Of the original 0.83, cars keep 0.48 and light trucks 0.35.
export function civilianVariant(base, fraction, variety = 1) {
  if (base.name === 'car') {
    if (fraction < 0.30 * variety) return hatchback;
    if (fraction < 0.46 * variety) return wagon;
    if (fraction < 0.50 * variety) return crossover;
  }
  if (base.name === 'suv') {
    if (fraction < 0.50 * variety) return crossover;
    if (fraction < 0.76 * variety) return pickup;
  }
  if (base.name === 'van') {
    if (fraction < 0.44 * variety) return minivan;
    if (fraction < 0.70 * variety) return delivery;
  }
  return base;
}

// The curb slots originally held a 4.30 by 1.76 m body. Use compact
// versions there, never a full-size pickup or van. Tile variants are 0–249.
export const PARKED = [
  withStats({ name: 'sedan', hl: 2.15, hw: 0.88 }),
  hatchback,
  withStats({ name: 'wagon', hl: 2.15, hw: 0.88 }),
  withStats({ name: 'crossover', hl: 2.10, hw: 0.88 }),
];

export function parkedStyle(variant = 0) {
  return variant < 85 ? 0 : variant < 155 ? 1 : variant < 185 ? 2 : 3;
}
