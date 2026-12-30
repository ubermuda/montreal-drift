import { usable } from '../../src/city/conditions.js';

const SOURCE = 'https://api.weather.gc.ca/collections/citypageweather-realtime/items/qc-147?f=json';

export function observation(data, now) {
  const c = data?.properties?.currentConditions;
  const sample = { at: Date.parse(c?.timestamp?.en), condition: c?.condition?.en, temp: c?.temperature?.value?.en };
  if (data?.id !== 'qc-147' || c?.station?.code?.en !== 'yul' || !usable(sample, now)) return null;
  const fr = c.condition.fr;
  if (typeof fr === 'string' && fr.trim() && fr.length < 100) sample.conditionFr = fr;
  return sample;
}

// Serve one station only. Never forward query strings, headers or player location to ECCC.
export async function stationResponse() {
  try {
    const r = await fetch(SOURCE, { signal: AbortSignal.timeout(8000) });
    const sample = r.ok && observation(await r.json(), Date.now());
    if (sample) return Response.json(sample, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=600' } });
  } catch { /* a failed observation is never a fresh one */ }
  return Response.json({ error: 'Station unavailable' }, { status: 503, headers: { 'Cache-Control': 'public, max-age=60' } });
}

export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL('/live/weather', request.url));
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  const response = await stationResponse();
  waitUntil(cache.put(key, response.clone()));
  return response;
}
