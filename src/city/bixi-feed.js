// Only the optional live switch crosses the network. The same two GBFS
// documents and timestamps back both the compendium and the street scene.
import winter from './bixi.json' with { type: 'json' };

export const offline = { ...winter, mode:'snapshot', updatedAt:Date.parse(winter.observed) };
const key = 'montreal-drift.bixi.gbfs.2-2.fr.v1';
const minute = 60000;
// Registry workers have no localStorage. Keep the same short cache in memory.
let lastPair;
export async function regularNetwork() {
  return (await import('./bixi-archive.js')).default;
}
const count = n => Number.isSafeInteger(n) && n >= 0 && n < 1000;

// Cubic fit to EPSG:2950 (pyproj, 41 × 41 samples across the game extent).
// For new and relocated stations only. Saved positions use PROJ directly.
export function project(lat, lon) {
  const a = lon + 73.57125, b = lat - 45.50125;
  const x = 0.032101 + 78148.503996*a + 98.5742*b + 0.013456*a*a - 1383.465254*a*b + 0.853931*b*b
          - 0.06297*a**3 + 0.029459*a*a*b - 11.984598*a*b*b - 0.004907*b**3;
  const z = -0.024766 + 69.318779*a - 111130.438171*b - 486.428501*a*a - 0.038321*a*b - 9.742851*b*b
          + 0.006905*a**3 + 0.26894*a*a*b - 0.042235*a*b*b + 0.00103*b**3;
  return { x:Math.round(x*100)/100, z:Math.round(z*100)/100 };
}

export function parseBixi([info,status], now, mode, sites = winter.stations) {
  const updatedAt = status.last_updated * 1000;
  const maxAge = mode === 'live' ? 5*minute : 6*60*minute;
  for (const feed of [info,status]) {
    const age = now - feed.last_updated*1000;
    if (!Number.isSafeInteger(feed.last_updated) || age < -minute || age > maxAge ||
        !Array.isArray(feed.data?.stations) || !feed.data.stations.length || feed.data.stations.length > 3000) throw Error('Invalid or stale BIXI data');
  }
  const locations = new Map();
  for (const site of sites) {
    if (!locations.has(site.id)) locations.set(site.id, []);
    locations.get(site.id).push(site);
  }
  const states = new Map(status.data.stations.map(s => [s.station_id,s]));
  const seen = new Set(), stations = [];
  for (const site of info.data.stations) {
    const { station_id:id, name, capacity, lat, lon } = site;
    const s = states.get(id);
    if (typeof id !== 'string' || !id || seen.has(id) || !s || !count(s.num_bikes_available) ||
        !count(s.num_docks_available) || !count(capacity) || !capacity || typeof name !== 'string' ||
        !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat-45.50125)>0.25 || Math.abs(lon+73.57125)>0.5 ||
        !Number.isSafeInteger(s.last_reported) || s.last_reported < 0 || s.last_reported > status.last_updated + 60) continue;
    seen.add(id);
    if (s.is_installed !== 1 || ![0,1].includes(s.is_renting) || ![0,1].includes(s.is_returning)) continue;
    const { x,z } = project(lat,lon);
    const candidates = locations.get(id);
    // Don't move a collision box using unvalidated coordinates. New sites
    // still get counts, a map position and an inventory entry.
    const fit = candidates?.find(old => Math.hypot(old.x-x,old.z-z) <= 1);
    stations.push({ id, name, code:site.short_name ?? id, external_id:site.external_id, capacity, lat, lon, x, z,
      area:fit?.area ?? '', file:fit?.file, dock:fit?.dock, active:!!(s.is_renting || s.is_returning),
      renting:!!s.is_renting, returning:!!s.is_returning, reported:s.last_reported,
      bikes:s.num_bikes_available, docks:s.num_docks_available });
  }
  if (!stations.length) throw Error('No installed BIXI stations');
  return { mode, updatedAt, observed:new Date(updatedAt).toISOString(), stations };
}

export async function readBixi({ fetcher = fetch, now = Date.now, signal, storage, sites } = {}) {
  if (!sites) {
    try { sites = [...winter.stations, ...(await regularNetwork()).stations]; }
    catch { sites = winter.stations; }
  }
  try { if (typeof window !== 'undefined') storage ??= window.localStorage; } catch { /* private browsing */ }
  let cached;
  try {
    cached = parseBixi(storage ? JSON.parse(storage.getItem(key)) : lastPair,now(),'cached',sites);
    if (now()-cached.updatedAt < minute) return cached;
  } catch { /* missing, stale or invalid */ }
  try {
    const timeout = AbortSignal.timeout(8000);
    const request = signal ? AbortSignal.any([signal,timeout]) : timeout;
    const pair = await Promise.all(['station_information','station_status'].map(async part => {
      const res = await fetcher(winter.source + part + '.json', { signal:request, credentials:'omit', redirect:'error' });
      if (!res.ok) throw Error('BIXI request failed');
      return res.json();
    }));
    const data = parseBixi(pair,now(),'live',sites);
    if (signal?.aborted) return offline;
    if (!storage) lastPair = pair;
    try { storage?.setItem(key,JSON.stringify(pair)); } catch { /* denied or full */ }
    return data;
  } catch { return cached ?? offline; }
}
