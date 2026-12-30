// Montréal city page, observed at Montréal-Trudeau. No location or time zone is read from the player.
const CACHE = 'drift-weather-qc-147-v1';
const MINUTE = 60000, POLL = 15 * MINUTE, MAX_AGE = 120 * MINUTE;
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});
const clockFr = new Intl.DateTimeFormat('fr-CA', {
  timeZone: 'America/Toronto', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});
export const montrealTime = (time, french = false) => (french ? clockFr : clock).format(time);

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

export function usable(sample, now) {
  return sample && Number.isFinite(sample.at) && sample.at <= now && now - sample.at < MAX_AGE
    && typeof sample.condition === 'string' && sample.condition.trim().length > 0 && sample.condition.length < 100
    && Number.isFinite(sample.temp) && Math.abs(sample.temp) <= 65;
}

// Visual estimates from the station's text description.
export function atmosphere(condition) {
  const snow = /snow|flurr|blizzard|ice pellet/i.test(condition);
  const rain = !snow && /rain|drizzle|shower|thunder/i.test(condition);
  const fog = /fog|mist|haze|smoke|blizzard|blowing snow/i.test(condition);
  const cloud = snow || rain || fog || /overcast|^cloudy|mostly cloudy/i.test(condition) ? 1
    : /partly|mainly|few|scattered/i.test(condition) ? 0.4 : 0;
  return { rain, cloud, fog, density: snow || rain ? (/light|drizzle/i.test(condition) ? 0.45 : 1) : 0 };
}

// Fixed summer solar noon in Montréal. Never cache or report it as an observation.
const summer = { at: Date.UTC(2026, 5, 21, 17), temp: 24, condition: 'Clear', ...atmosphere('Clear') };
const midday = solarPosition(summer.at);

/** Called each frame. Wall clock checks are cheap, sky and panel changes happen once a minute or on a state change. */
export function createConditions(apply, report) {
  let enabled = false, clockOn = false, sunny = false, minute = -1, pending, sample, cached = false, failed = false, next = 0;
  const describe = data => ({ ...data, ...atmosphere(data.condition) });
  function show(now) {
    minute = Math.floor(now / MINUTE);
    const weather = enabled && usable(sample, now) ? sample : null;
    const sun = clockOn ? solarPosition(now) : sunny ? midday : null;
    const surface = apply(sun, weather ?? (sunny ? summer : null));
    const light = sun?.y > 0 ? 'Daylight' : sun?.y > -.1 ? 'Twilight' : 'Night';
    const lightFr = { Daylight:'Jour', Twilight:'Crépuscule', Night:'Nuit' }[light];
    report('liveTime', clockOn ? {
      message: montrealTime(now) + ' · ' + light + ' (estimated)',
      fr: montrealTime(now, true) + ' · ' + lightFr + ' (estimation)',
    } : null);
    const fallback = sunny ? 'Sunny Montréal' : 'Default snow';
    let message = (pending ? 'Checking station…' : 'Weather unavailable') + ' · ' + fallback;
    let fr = (pending ? 'Vérification de la station…' : 'Météo indisponible') + ' · ' + (sunny ? 'Montréal au soleil' : 'Neige par défaut');
    if (weather) {
      const label = failed ? 'Update failed · Cached' : cached ? 'Cached' : 'Observed';
      message = `${label} · Montréal-Trudeau · ${weather.condition} · ${weather.temp} °C`;
      const labelFr = failed ? 'Échec de la mise à jour · En cache' : cached ? 'En cache' : 'Observation';
      const condition = weather.conditionFr ? weather.conditionFr + ' · ' : '';
      fr = `${labelFr} · Montréal-Trudeau · ${condition}${weather.temp.toLocaleString('fr-CA')} °C`;
      if (surface) {
        message += ' · ' + (surface.message ?? surface);
        fr += ' · ' + (surface.fr ?? surface);
      }
    }
    report('liveWeather', enabled ? { message, fr, updatedAt: weather?.at } : null);
  }

  async function refresh() {
    const request = new AbortController();
    pending = request;
    const timeout = setTimeout(() => request.abort(), 10000);
    try {
      const r = await fetch('/live/weather', { signal: request.signal, mode: 'same-origin', credentials: 'omit', redirect: 'error' });
      if (!r.ok) throw Error();
      const fresh = await r.json();
      if (pending !== request) return;
      if (!usable(fresh, Date.now()) || (usable(sample, Date.now()) && fresh.at < sample.at)) throw Error();
      sample = describe(fresh); cached = failed = false;
      next = Date.now() + POLL;
      try { localStorage.setItem(CACHE, JSON.stringify({ sample: fresh, next })); } catch { /* memory only */ }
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
    const changed = weather !== enabled || time !== clockOn || sunny !== !!params.sunny;
    if (!changed && !time && !weather) return;
    sunny = !!params.sunny;
    const now = Date.now();
    if (weather !== enabled) {
      enabled = weather;
      if (!weather) {
        pending?.abort(); pending = null;
      } else if (!sample) {
        try {
          const saved = JSON.parse(localStorage.getItem(CACHE));
          if (usable(saved?.sample, now) && Number.isFinite(saved.next) && saved.next <= now + POLL) {
            sample = describe(saved.sample); next = saved.next;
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
