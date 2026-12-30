// World metres, seconds, +Y up. The city and its deck samplers already include ?scale.
export const GRAVITY = 9.81;

// Estimated tyre separation speed along the road normal, m/s. Fade in
// beyond suspension travel and return at most 4% of normal impact energy.
export function reboundSpeed(impact) {
  return Math.max(0, Math.min(1.8, .2 * impact, .55 * (impact - 3.5)));
}
