import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshot, onRequestGet } from '../functions/live/traffic.js';
import { roadConditions } from '../src/city/live-traffic.js';

function feed(url) {
  const name = url.includes('evenements') ? 'evenements' : 'chantiers_mtmdet';
  const properties = { identifiant: 42, debut: '2026/07/01 08:00:00', fin: '2026/12/31 08:00:00' };
  const geometry = { type: 'LineString', coordinates: [[-73.57125, 45.50125], [-73.57125, 45.50225]] };
  return Response.json({ name, type: 'FeatureCollection', features: [
    { properties, geometry },
    { properties: { identifiant: 43 }, geometry: { type: 'LineString', coordinates: [[-71, 46], [-71, 47]] } },
  ] });
}

test('MTMD lines use the game origin, stable source IDs and local DST boundaries', async () => {
  const start = Date.parse('2026-07-01T12:00Z'), end = Date.parse('2026-12-31T13:00Z');
  assert.equal((await snapshot(start - 1, feed)).events.length, 1);
  const data = await snapshot(start, feed);
  assert.deepEqual(data.events.map(e => e.id), ['mtmd:warning:42', 'mtmd:works:42']);
  assert.equal(data.events[1].until, end);
  assert.ok(Math.abs(data.events[0].line[3] + 111) < 2);
  assert.equal(roadConditions(data, start)(0, 0, start), 0.5);
  assert.equal((await snapshot(end, feed)).events.length, 1);
  await assert.rejects(snapshot(start, () => Response.json({})));
});

test('Pages shares snapshots across queries and briefly caches failures', async t => {
  let calls = 0, fail = false;
  const entries = new Map();
  const original = globalThis.caches;
  t.after(() => { if (original) globalThis.caches = original; else delete globalThis.caches; });
  globalThis.caches = { default: { match: key => entries.get(key.url)?.clone(), put: (key, r) => entries.set(key.url, r) } };
  t.mock.method(globalThis, 'fetch', url => {
    calls++;
    return fail ? new Response(null, { status: 502 }) : feed(url);
  });
  const get = query => onRequestGet({ request: new Request('https://game.example/live/traffic?' + query), waitUntil() {} });
  const first = await get('one');
  assert.match(first.headers.get('cache-control'), /s-maxage=300/);
  assert.deepEqual(await first.json(), await (await get('two')).json());
  assert.equal(calls, 2);
  entries.clear();
  fail = true;
  assert.equal((await get('three')).status, 503);
  assert.equal((await get('four')).status, 503);
  assert.equal(calls, 4);
});
