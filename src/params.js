// Every number that shapes the handling. Speeds are km/h as shown on the HUD,
// angles are degrees, times are seconds.
//
// The defaults come from playing Toronto Drift's starting coupe and timing
// what its screen shows (speed readout and minimap rotation). See README.md.
export const PARAMS = {
  // key: [group, label, default, min, max, step, hint]
  grip: ['Grip', 'Grip', 12, 2, 30, 0.5, 'How fast the car stops sliding sideways. Lower feels icier.'],
  driftGrip: ['Grip', 'Grip in a drift', 20, 1, 40, 0.5, 'Same, while Space is held in a turn. Lower runs wider.'],

  slideAngle: ['Drift', 'Slide angle', 50, 0, 90, 1, 'How far the body swings out from the direction of travel.'],
  slideIn: ['Drift', 'Swing-out time', 0.13, 0.03, 0.6, 0.01, 'Higher eases into the slide.'],
  slideOut: ['Drift', 'Recovery time', 0.1, 0.03, 0.6, 0.01, 'Higher takes longer to straighten up.'],
  exitCatch: ['Drift', 'Exit kick', 0.6, 0, 1, 0.05, 'Share of the slide angle that becomes extra turn on release.'],
  driftTurn: ['Drift', 'Drift turn rate', 157, 60, 260, 1, 'Degrees per second once the drift has built up.'],
  driftBuild: ['Drift', 'Drift build-up time', 0.74, 0.05, 1.2, 0.01, 'Time to reach the full drift turn rate.'],
  driftSpeed: ['Drift', 'Drift settles at', 34, 0, 150, 1, 'Speed a long full-throttle drift slows down to.'],
  driftLoss: ['Drift', 'Drift speed loss', 75, 0, 200, 1, 'Most speed lost per second, full throttle.'],

  turnSlow: ['Steering', 'Turn rate, slow', 105, 30, 220, 1, 'Degrees per second at about 25 km/h.'],
  turnFast: ['Steering', 'Turn rate, fast', 87, 20, 200, 1, 'Degrees per second at 110 km/h and up.'],
  turnLow: ['Steering', 'Parking-speed turn', 4.3, 1, 10, 0.1, 'Degrees per second for each km/h, below about 25 km/h.'],
  steerTime: ['Steering', 'Steering response', 0.13, 0.01, 0.4, 0.005, 'Higher feels heavier.'],

  accelLow: ['Speed', 'Launch', 52, 10, 120, 1, 'km/h gained per second, up to the shift speed.'],
  shiftSpeed: ['Speed', 'Shift speed', 61, 20, 150, 1, 'Where the strong launch ends.'],
  accelHigh: ['Speed', 'Pull after shift', 17, 2, 60, 0.5, 'km/h gained per second, fading towards top speed.'],
  topSpeed: ['Speed', 'Top speed', 200, 60, 320, 5, 'A guess: Toronto Drift passed 148 before running out of road.'],
  brake: ['Speed', 'Brake', 150, 30, 300, 5, 'km/h lost per second.'],
  handbrake: ['Speed', 'Space, going straight', 120, 0, 300, 5, 'km/h lost per second with no steering.'],
  coast: ['Speed', 'Coasting', 36, 0, 100, 1, 'km/h lost per second with no throttle.'],
  reverseSpeed: ['Speed', 'Reverse top speed', 58, 10, 120, 1, ''],
  worldScale: ['Speed', 'Ground covered', 1, 0.5, 2, 0.05, 'Distance travelled for the speed shown.'],

  view: ['View', 'Rendering distance', 480, 200, 2000, 20, 'Metres you can see before the haze closes, downtown page only. Farther is more work for the computer.'],

  traffic: ['Traffic', 'Cars around you', 36, 0, 80, 1, 'Moving cars within about 300 m, downtown page only. 0 is an empty city.'],

  emergencyRate: ['Fleet', 'Emergency vehicles', 1, 0, 2, 0.1, 'Relative frequency of emergency vehicles and calls. Zero stops calls and new spawns.'],
  sirenVolume: ['Fleet', 'Siren volume', 35, 0, 100, 5, 'Percent. Zero mutes sirens.'],
  emergencyFlashes: ['Fleet', 'Flashing lights', 1, 0, 1, 1, 'Zero keeps emergency lights steady during calls.'],

  missGap: ['Heat', 'Near miss distance', 2, 0.3, 4, 0.1, 'Most metres of air between you and a moving car.'],
  missHeat: ['Heat', 'Heat per near miss', 25, 2, 100, 1, '% of the meter for a middling pass. Closer, faster and in a row gives more.'],
  threadBonus: ['Heat', 'Threading bonus', 1.5, 1, 5, 0.25, 'Between two moving cars: this many times what the two passes would give.'],
  streakTime: ['Heat', 'Time to keep a streak', 8, 1, 30, 1, 'Seconds to find the next near miss before the bonus is lost.'],
  heatLoss: ['Heat', 'Cooling', 1.5, 0, 10, 0.5, '% of the meter lost per second, from 4 seconds after the last near miss.'],
  fireTime: ['Heat', 'Seconds on fire', 8, 2, 30, 1, 'A near miss adds up to 3 back.'],
  nitroPush: ['Heat', 'Nitro push', 50, 10, 150, 5, 'km/h gained per second on top of the engine.'],
  nitroTop: ['Heat', 'Nitro extra top speed', 60, 0, 150, 5, 'km/h above the normal top speed.'],
  nitroTime: ['Heat', 'Seconds of nitro', 3.5, 1, 15, 0.5, 'How long a full meter lasts.'],

  camLag: ['Camera', 'Camera lag', 0.1, 0, 0.8, 0.01, 'Higher lets the car turn further before the view follows.'],
  camSlide: ['Camera', 'Look into slide', 0, 0, 1, 0.05, '0 follows the travel direction, 1 follows the nose.'],
  camDist: ['Camera', 'Distance', 8.2, 4, 20, 0.1, 'Metres.'],
  camHeight: ['Camera', 'Height', 3.15, 1, 10, 0.1, 'Metres.'],
  camPull: ['Camera', 'Pull back at speed', -0.45, -3, 6, 0.05, 'Extra metres at 100 km/h. Below 0 moves closer.'],
  camFov: ['Camera', 'Field of view', 92, 35, 110, 1, 'Wider makes the road rush by faster. Move the camera closer to match.'],
};

export const defaults = () =>
  Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, v[2]]));

/** Keep only known keys with finite values, clamped to their slider range. */
export function clean(values) {
  const out = defaults();
  for (const k of Object.keys(out)) {
    const n = values?.[k];
    if (typeof n === 'number' && Number.isFinite(n)) {
      out[k] = Math.min(PARAMS[k][4], Math.max(PARAMS[k][3], n));
    }
  }
  return out;
}
