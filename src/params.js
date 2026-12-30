// Every number that shapes the handling. Speeds are km/h at default scale,
// angles are degrees, times are seconds.
//
// The defaults come from playing Toronto Drift's starting coupe and timing
// what its screen shows (speed readout and minimap rotation). See README.md.
export const LIVE_GROUP = 'Montréal conditions';
const buses = !!import.meta.env?.VITE_STM_SNAPSHOT;
export const available = key => key !== 'liveBuses' || buses;
export const PARAMS = {
  // key: [group, label, default, min, max, step, hint]
  sunny: [LIVE_GROUP, 'Sunny Montréal', 0, 0, 1, 1], // selected by preset, independent of the live switches
  liveTime: [LIVE_GROUP, 'Montréal time', 0, 0, 1, 1, 'Use the device clock for local daylight and night. Off uses the preset time.'],
  liveWeather: [LIVE_GROUP, 'Station weather', 0, 0, 1, 1, 'Estimate seasonal snow cover, road appearance and grip from airport weather.'],
  liveTraffic: [LIVE_GROUP, 'Traffic slowdowns', 0, 0, 1, 1, 'Estimate delays near Québec road warnings and work zones.'],
  liveBuses: [LIVE_GROUP, 'STM bus positions', 0, 0, 1, 1, buses ? 'Estimate bus movement from recent STM reports.' : 'Feed unavailable. Buses use the local simulation.'],
  liveBixi: [LIVE_GROUP, 'BIXI availability', 0, 0, 1, 1, 'Use recent bike and dock counts where available.'],
  liveAircraft: [LIVE_GROUP, 'YUL aircraft', 0, 0, 1, 1, 'Simulated approaches and departures on estimated routes.'],

  radioVolume: ['Radio', 'Playback volume', 60, 0, 100, 1, 'Volume for live stations and local files in Radio (J).'],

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
  worldScale: ['Speed', 'Ground covered', 1, 0.5, 2, 0.05, 'Multiplies travel at a given engine speed. The speedometer shows actual road km/h.'],

  view: ['View', 'Rendering distance', 480, 200, 2000, 20, 'Detailed streets in metres. A lighter skyline continues beyond them and reaches farther from high ground.'],

  traffic: ['Traffic', 'Cars around you', 36, 0, 80, 1, 'Moving cars within about 300 m. 0 is an empty city.'],

  parkedDensity: ['Traffic', 'Curb parking', 1, 0, 1, 0.05, 'Share of available curb spaces used. Reload the page to apply.'],
  trafficSpeed: ['Traffic', 'Cruising speed', 1, 0.5, 1.25, 0.05, 'Multiplier for moving traffic. Drivers still brake for obstacles and turns.'],
  hornVolume: ['Traffic', 'Horn volume', 40, 0, 100, 5, 'Hold H or the left face button (X / Square). Zero mutes all horns. Sirens have their own volume.'],
  trafficGap: ['Traffic', 'Queue spacing', 2.2, 1.5, 6, 0.1, 'Metres between stopped vehicles in the same lane.'],

  civilianVariety: ['Fleet', 'Civilian variety', 1, 0, 1, 0.05, 'Mix in hatchbacks, wagons, crossovers, pickups, minivans and delivery vans. Zero keeps the original moving car types. Press R to refresh.'],
  busRate: ['Fleet', 'Bus frequency', 1, 0, 2, 0.1, 'Relative chance on major roads. Press R to refresh traffic immediately.'],
  taxiRate: ['Fleet', 'Taxi frequency', 1, 0, 2, 0.1, 'Relative chance for new vehicles. Zero stops new taxis.'],

  garbageRate: ['Fleet', 'Garbage trucks', 1, 0, 2, 0.1, 'Relative chance of new garbage trucks on eligible streets.'],
  winterRate: ['Fleet', 'Winter equipment', 1, 0, 2, 0.1, 'Street plows and sidewalk tractors. Zero removes both.'],

  emergencyRate: ['Emergency', 'Emergency vehicles', 1, 0, 2, 0.1, 'Relative chance of police cars, ambulances and fire trucks. Zero stops new units and ends active calls.'],
  responseRate: ['Emergency', 'Call frequency', 1, 0, 2, 0.1, 'How often a unit responds and nearby drivers yield. Zero ends calls but keeps vehicles in normal traffic.'],
  sirenVolume: ['Emergency', 'Siren volume', 35, 0, 100, 5, 'Percent. Zero mutes sirens without changing calls or lights.'],
  emergencyFlashes: ['Emergency', 'Flashing lights', 1, 0, 1, 1, 'Zero for steady lights during calls. One for flashing lights.'],

  rebound: ['Collisions', 'Bounce', 1, 0, 2, 0.05, 'Multiplier for rebound from walls, cars and posts.'],
  scrape: ['Collisions', 'Scrape friction', 1, 0, 2, 0.05, 'Drag along walls and other surfaces. Zero lets you slide freely.'],
  playerMass: ['Collisions', 'Player mass', 1, 0.7, 3, 0.05, 'Tonnes. A heavier car pushes other vehicles further.'],
  sturdiness: ['Collisions', 'Player sturdiness', 1, 0.5, 2, 0.05, 'A stronger body rebounds more and spins less on impact.'],
  spinTime: ['Collisions', 'Spin recovery', 0.28, 0.05, 0.7, 0.01, 'Seconds for crash spin to fade by about two thirds.'],

  postStrength: ['Breakables', 'Break strength', 1, 0.5, 2, 0.05, 'Scales how hard you must hit lamps, trees and hydrants to bend or break them.'],
  breakCost: ['Breakables', 'Breaking slowdown', 1, 0, 2, 0.05, 'Speed lost when breaking through a post.'],
  coneLoss: ['Breakables', 'Cone slowdown', 1.2, 0, 10, 0.1, 'Percent of speed lost per cone knocked over.'],

  snowSpray: ['Effects', 'Tyre spray', 1, 0, 2, 0.05, 'Amount of snow thrown by the rear wheels.'],
  trackInk: ['Effects', 'Tyre marks', 1, 0, 1.25, 0.05, 'Strength of fresh tracks in the snow.'],
  impactSnow: ['Impacts', 'Snow bursts', 1, 0, 2, 0.05, 'Snow thrown up by impacts and falling objects.'],
  impactJolt: ['Impacts', 'Body shake', 1, 0, 2, 0.05, 'How far the body rocks after a collision.'],

  missGap: ['Heat', 'Near miss distance', 2, 0.3, 4, 0.1, 'Most metres of air between you and a moving car.'],
  missHeat: ['Heat', 'Heat per near miss', 25, 2, 100, 1, '% of the meter for a middling pass. Closer, faster and in a row gives more.'],
  threadBonus: ['Heat', 'Threading bonus', 1.5, 1, 5, 0.25, 'Between two moving cars: this many times what the two passes would give.'],
  streakTime: ['Heat', 'Time to keep a streak', 8, 1, 30, 1, 'Seconds to find the next near miss before the bonus is lost.'],
  heatLoss: ['Heat', 'Cooling', 1.5, 0, 10, 0.5, '% of the meter lost per second, once the cooling delay ends.'],
  coolDelay: ['Heat', 'Cooling delay', 4, 0, 15, 0.5, 'Seconds before the meter starts cooling.'],
  driftHeat: ['Heat', 'Heat from drifts', 4, 0, 15, 0.5, 'Percent per second for sustained drifts, up to half the meter.'],
  fireTime: ['Heat', 'Seconds on fire', 8, 2, 30, 1, 'A near miss adds up to 3 back.'],
  nitroStart: ['Nitro', 'Starting charge', 8, 0, 50, 1, 'Percent of the meter needed to start boosting.'],
  nitroPush: ['Nitro', 'Nitro push', 50, 10, 150, 5, 'km/h gained per second on top of the engine.'],
  nitroTop: ['Nitro', 'Nitro extra top speed', 60, 0, 150, 5, 'km/h above the normal top speed.'],
  nitroTime: ['Nitro', 'Seconds of nitro', 3.5, 1, 15, 0.5, 'How long a full meter lasts.'],

  camLag: ['Camera', 'Camera lag', 0.1, 0, 0.8, 0.01, 'Higher lets the car turn further before the view follows.'],
  camSlide: ['Camera', 'Look into slide', 0, 0, 1, 0.05, '0 follows the travel direction, 1 follows the nose.'],
  camDist: ['Camera', 'Distance', 8.2, 4, 20, 0.1, 'Metres.'],
  camHeight: ['Camera', 'Height', 3.15, 1, 10, 0.05, 'Metres.'],
  camApproach: ['Camera', 'Closer at speed', 100, 0, 100, 5, 'Ease closer and lower from 20 to 110 km/h. Zero restores the original chase view.'],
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
      out[k] = PARAMS[k][0] === LIVE_GROUP ? Number(available(k) && n === 1) : Math.min(PARAMS[k][4], Math.max(PARAMS[k][3], n));
    }
  }
  return out;
}
