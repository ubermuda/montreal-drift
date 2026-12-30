// ECCC's Montréal-Trudeau report describes the air at one station. These
// are gameplay estimates, including the amount of snow left after a thaw.
const winter = { road: 'default', snowCover: 1, gripMultiplier: 1, foliage: 0 };
const clamp = x => Math.min(1, Math.max(0, x));
const month = new Intl.DateTimeFormat('en', { timeZone: 'America/Toronto', month: 'numeric' });

export function estimateSeason(sample) {
  if (!sample || !Number.isFinite(sample.temp) || !Number.isFinite(sample.at) || !Number.isFinite(new Date(sample.at).getTime())
    || typeof sample.condition !== 'string' || !sample.condition.trim()) return winter;
  const { temp, condition, at } = sample;
  const m = Number(month.format(at));
  const foliage = m >= 9 && m <= 11 ? 1 : 0;
  const cover = (m <= 4 || m >= 11) ? clamp((5 - temp) / 10) : 0;
  const rain = sample.rain || /rain|drizzle|shower|thunder/i.test(condition);
  const ice = /freezing (rain|drizzle|fog)|ice pellets|black ice/i.test(condition) || (rain && temp <= 0 && !/snow/i.test(condition));
  const snow = /snow|flurr|blizzard/i.test(condition);
  if (ice) return { road: 'ice', snowCover: snow ? Math.max(.6, cover) : cover, gripMultiplier: .46, foliage };
  if (snow) return { road: 'snow', snowCover: clamp(1 - Math.max(0, temp) * .16), gripMultiplier: .83, foliage };
  if (rain) return { road: 'wet', snowCover: cover, gripMultiplier: 1.06, foliage };
  return { road: cover >= .5 ? 'snow' : 'dry', snowCover: cover, gripMultiplier: 1.42 - .42 * cover, foliage };
}

export function createSeason({ city, params }) {
  let current = winter;
  // Reuse one view at 120 Hz and keep slider changes live.
  const adjusted = Object.create(params, {
    grip: { get: () => params.grip * current.gripMultiplier },
    driftGrip: { get: () => params.driftGrip * current.gripMultiplier },
  });
  return {
    setWeather(sample) {
      current = estimateSeason(sample);
      city.setSeason(current);
    },
    update() {}, // Changes only when the station report changes.
    drivingParams: () => current.gripMultiplier === 1 ? params : adjusted,
    get snowCover() { return current.snowCover; },
    get gripMultiplier() { return current.gripMultiplier; },
    get road() { return current.road; },
  };
}
