// Québec MTMD, CC BY 4.0. Sources and transformation in docs/live-traffic.md.
import proj4 from 'proj4';
import area from '../../tools/map/areas/central.json' with { type: 'json' };

const base = 'https://ws.mapserver.transports.gouv.qc.ca/swtq?service=wfs&version=2.0.0&request=getfeature';
const layers = [
  ['warning', 'evenements', 'AvertissementRoutier'],
  ['works', 'chantiers_mtmdet', 'TravauxRoutiers'],
];
// EPSG:2950, same rounded metre origin as tools/map/import_osm.py.
const projection = proj4('+proj=tmerc +lat_0=0 +lon_0=-73.5 +k=0.9999 +x_0=304800 +y_0=0 +ellps=GRS80 +units=m');
const [ox, oy] = projection.forward([...area.centre].reverse()).map(Math.round);

const local = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
function instant(value) {
  // WFS publishes local wall times without offsets. Prefer the earlier hour on fall-back.
  const wall = Date.parse(value.replaceAll('/', '-').replace(' ', 'T') + 'Z');
  for (const hours of [4, 5]) {
    const ms = wall + hours * 3600000;
    const p = Object.fromEntries(local.formatToParts(ms).map(({ type, value }) => [type, value]));
    if (`${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}:${p.second}` === value) return ms;
  }
  return NaN;
}

async function readLayer([kind, layer, name], now, fetcher) {
  const url = `${base}&typename=ms:${layer}&outfile=${name}&srsname=EPSG:4326&outputformat=geojson`;
  const response = await fetcher(url, { signal: AbortSignal.timeout(8000), redirect: 'manual' });
  if (!response.ok) throw Error('WFS status ' + response.status);
  const data = await response.json();
  if (data.type !== 'FeatureCollection' || data.name !== layer || !Array.isArray(data.features)) throw Error('Unexpected WFS data');
  const events = [];
  for (const { properties: p, geometry } of data.features) {
    if (!p?.identifiant || geometry?.type !== 'LineString' || geometry.coordinates.length < 2) continue;
    if (!geometry.coordinates.some(([lon, lat]) => lon > -74 && lon < -73.4 && lat > 45.4 && lat < 45.73)) continue;
    const until = kind === 'works' ? instant(p.fin) : null;
    if (kind === 'works' && !(instant(p.debut) <= now && now < until)) continue;
    const line = [];
    for (const [lon, lat] of geometry.coordinates) {
      const [east, north] = projection.forward([lon, lat]);
      line.push(Math.round(east - ox), Math.round(oy - north));
    }
    events.push({ id: `mtmd:${kind}:${p.identifiant}`, kind, line, until });
  }
  return events;
}

export async function snapshot(now, fetcher = fetch) {
  const reports = await Promise.all(layers.map(layer => readLayer(layer, now, fetcher)));
  return { version: 1, updatedAt: now, events: reports.flat() };
}

export async function onRequestGet({ request, waitUntil }) {
  // Ignore query strings and player headers. Cache per Pages host and edge location.
  const key = new Request(new URL('/live/traffic', request.url));
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  let response;
  try {
    response = Response.json(await snapshot(Date.now()), {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' },
    });
  } catch (error) {
    console.warn('MTMD refresh failed', error.message);
    response = Response.json({ error: 'Road reports unavailable' }, {
      status: 503, headers: { 'Cache-Control': 'public, max-age=60' },
    });
  }
  waitUntil(cache.put(key, response.clone()));
  return response;
}
