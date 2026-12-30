import { withStats } from './vehicle-stats.js';
// Metres, nose along +x. Dimensions include the scraper and the rear loading step.
export const plow = withStats({ name: 'plow', hl: 3.8, hw: 1.34, often: 0.05, pace: 0.76, axle: 1.95, roads: ['primary', 'secondary', 'tertiary', 'residential'] });
export const garbage = withStats({ name: 'garbage', rate: 'garbageRate', hl: 3.9, hw: 1.18, often: 0.035, pace: 0.8, axle: 2.25, roads: ['primary', 'secondary', 'tertiary', 'residential', 'unclassified'] });
export const tractor = withStats({ name: 'tractor', hl: 1.5, hw: 0.63, often: 0, roads: [] });
