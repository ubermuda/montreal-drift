// Montréal city page, observed at Montréal-Trudeau. No location or time zone is read from the player.
const SOURCE = 'https://api.weather.gc.ca/collections/citypageweather-realtime/items/qc-147?f=json';
const CACHE = 'drift-weather-qc-147-v1';
const MINUTE = 60000, POLL = 15 * MINUTE, MAX_AGE = 120 * MINUTE;
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});
export const montrealTime = time => clock.format(time);

// NOAA approximation, UTC and east-positive longitude. World axes are east, up, south.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
export function solarPosition(time) {
  const year = new Date(time).getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const g = 2 * Math.PI * (time - start - 43200000) / (Date.UTC(year + 1, 0, 1) - start);
  const { sin, cos, PI } = Math;
  const eq = 229.18 * (0.000075 + 0.001868*cos(g) - 0.032077*sin(g) - 0.014615*cos(2*g) - 0.040849*sin(2*g));
  const dec = 0.006918 - 0.399912*cos(g) + 0.070257*sin(g) - 0.006758*cos(2*g) + 0.000907*sin(2*g)
    - 0.002697*cos(3*g) + 0.00148*sin(3*g);
  const lat = 45.50 * PI / 180;
  const hour = ((time / MINUTE % 1440 + eq) / 4 - 73.57 - 180) * PI / 180;
  return {
    x: -cos(dec) * sin(hour),
    y: sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(hour),
    z: sin(lat) * cos(dec) * cos(hour) - cos(lat) * sin(dec),
  };
}

function usable(sample, now) {
  return sample && Number.isFinite(sample.at) && sample.at <= now && now - sample.at < MAX_AGE
    && typeof sample.condition === 'string' && sample.condition.trim().length > 0 && sample.condition.length < 100
    && Number.isFinite(sample.temp) && Math.abs(sample.temp) <= 65;
}

export function observation(data, now) {
  const c = data?.properties?.currentConditions;
  const sample = { at: Date.parse(c?.timestamp?.en), condition: c?.condition?.en, temp: c?.temperature?.value?.en };
  if (data?.id !== 'qc-147' || c?.station?.code?.en !== 'yul' || !usable(sample, now)) return null;
  return sample;
}

// Visual estimates from the station's text description. Snow on the ground is part of the map.
export function atmosphere(condition) {
  const snow = /snow|flurr|blizzard|ice pellet/i.test(condition);
  const rain = !snow && /rain|drizzle|shower|thunder/i.test(condition);
  const fog = /fog|mist|haze|smoke|blizzard|blowing snow/i.test(condition);
  const cloud = snow || rain || fog || /overcast|^cloudy|mostly cloudy/i.test(condition) ? 1
    : /partly|mainly|few|scattered/i.test(condition) ? 0.4 : 0;
  return { rain, cloud, fog, density: snow || rain ? (/light|drizzle/i.test(condition) ? 0.45 : 1) : 0 };
}

/** Called each frame. Wall clock checks are cheap, sky and panel changes happen once a minute or on a state change. */
export function createConditions(setSky, report) {
  let enabled = false, clockOn = false, minute = -1, pending, sample, cached = false, failed = false, next = 0;
  function show(now) {
    minute = Math.floor(now / MINUTE);
    const weather = enabled && usable(sample, now) ? sample : null;
    const sun = clockOn ? solarPosition(now) : null;
    setSky(sun, weather ? { ...weather, ...atmosphere(weather.condition) } : null);
    const light = sun?.y > 0 ? 'Daylight' : sun?.y > -.1 ? 'Twilight' : 'Night';
    report('liveTime', clockOn ? { message: montrealTime(now) + ' · ' + light + ' (estimated)' } : null);
    let message = pending ? 'Checking station… · Default snow' : 'Weather unavailable · Default snow';
    if (weather) {
      const label = failed ? 'Update failed · Cached' : cached ? 'Cached' : 'Observed';
      message = `${label} · Montréal-Trudeau · ${weather.condition} · ${weather.temp} °C`;
    }
    report('liveWeather', enabled ? { message, updatedAt: weather?.at } : null);
  }

  async function refresh() {
    const request = new AbortController();
    pending = request;
    const timeout = setTimeout(() => request.abort(), 10000);
    try {
      const r = await fetch(SOURCE, { signal: request.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw Error();
      const fresh = observation(await r.json(), Date.now());
      if (pending !== request) return;
      if (!fresh || (usable(sample, Date.now()) && fresh.at < sample.at)) throw Error();
      sample = fresh; cached = failed = false;
      next = Date.now() + POLL;
      try { localStorage.setItem(CACHE, JSON.stringify({ sample, next })); } catch { /* memory only */ }
    } catch {
      if (pending !== request) return;
      failed = true; next = Date.now() + 5 * MINUTE;
    } finally {
      clearTimeout(timeout);
      if (pending === request) { pending = null; show(Date.now()); }
    }
  }

  return function update(params) {
    const time = !!params.liveTime, weather = !!params.liveWeather;
    if (!time && !weather && !enabled && !clockOn) return;
    const now = Date.now();
    const changed = weather !== enabled || time !== clockOn;
    if (weather !== enabled) {
      enabled = weather;
      if (!weather) {
        pending?.abort(); pending = null;
      } else if (!sample) {
        try {
          const saved = JSON.parse(localStorage.getItem(CACHE));
          if (usable(saved?.sample, now) && Number.isFinite(saved.next) && saved.next <= now + POLL) {
            sample = saved.sample; next = saved.next;
          }
        } catch { /* optional cache */ }
      }
      cached = true;
    }
    clockOn = time;
    if (enabled && !pending && (now >= next || next > now + POLL)) refresh();
    if (changed || minute !== Math.floor(now / MINUTE)) show(now);
  };
}
