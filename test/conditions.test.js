import { setLanguage } from '../src/i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { defaults, clean } from '../src/params.js';
import { ROAD_GLOW, haloMaterial, poolMaterial } from '../src/city/glow.js';
import { createSky } from '../src/city/sky.js';
import { atmosphere, createConditions, montrealTime, solarPosition } from '../src/city/conditions.js';
import { observation, onRequestGet } from '../functions/live/weather.js';
import { optionalLayer, statusText } from '../src/city/live.js';

const now = Date.parse('2026-12-30T03:00:00Z');
const minute = 60000;
const weather = { liveWeather: 1 };
const fixture = (at = now) => ({ id: 'qc-147', properties: { currentConditions: {
  station: { code: { en: 'yul' } }, timestamp: { en: new Date(at).toISOString() },
  temperature: { value: { en: -0.7 } }, condition: { en: 'Light Snow' },
} } });
const settle = () => new Promise(resolve => setImmediate(resolve));

test('Montréal follows both DST changes and the sun rises in the east', () => {
  const time = iso => montrealTime(Date.parse(iso)).slice(0, 5);
  assert.equal(time('2026-03-08T06:59Z'), '01:59');
  assert.equal(time('2026-03-08T07:00Z'), '03:00');
  assert.equal(time('2026-11-01T05:59Z'), '01:59');
  assert.equal(time('2026-11-01T06:00Z'), '01:00');
  const sun = hour => solarPosition(Date.parse('2026-06-21T' + hour + ':00Z'));
  assert.ok(sun('05').y < 0 && sun('17').y > .9);
  assert.ok(sun('12').x > 0 && sun('22').x < 0);
  assert.ok(sun('17').z > 0);
});

test('lighting, clear skies, rain, fog and snow restore the original winter scene when disabled', () => {
  const scene = new THREE.Scene();
  const { setConditions } = createSky(scene);
  const snow = scene.children.find(c => c.isPoints);
  const light = scene.children.find(c => c.isDirectionalLight);
  const state = () => [scene.fog.color.getHex(), scene.fog.far, light.color.getHex(), light.intensity, snow.visible];
  const initial = state();
  const halo = haloMaterial(), pool = poolMaterial();
  assert.equal(ROAD_GLOW.value, 1);
  setConditions(solarPosition(Date.parse('2026-06-21T17:00Z')), atmosphere('Clear'));
  assert.ok(halo.uniforms.brightness.value < .1 && pool.uniforms.brightness.value < .1);
  assert.ok(light.intensity > initial[3]); assert.equal(snow.visible, false);
  setConditions(solarPosition(now), atmosphere('Light Rain and Fog'));
  assert.equal(ROAD_GLOW.value, 1);
  assert.ok(light.intensity < initial[3]); assert.ok(scene.fog.far < initial[1]);
  assert.equal(snow.material.uniforms.rain.value, 1);
  setConditions(null, atmosphere('Light Snow'));
  assert.equal(snow.material.uniforms.rain.value, 0);
  assert.ok(snow.geometry.drawRange.count < 1700);
  setConditions(null, null);
  assert.equal(ROAD_GLOW.value, 1);
  assert.deepEqual(state(), initial);
  assert.equal(snow.geometry.drawRange.count, 1700);
});

test('only recent Montréal observations qualify, with freshness from observation time', () => {
  assert.equal(observation(fixture(now + minute), now), null);
  assert.equal(observation(fixture(now - 120 * minute), now), null);
  assert.equal(observation({ ...fixture(), id: 'other' }, now), null);
  assert.equal(observation({}, now), null);
  assert.equal(observation(fixture(), now).temp, -0.7);
  const bilingual = fixture();
  bilingual.properties.currentConditions.condition.fr = 'Neige faible';
  assert.equal(observation(bilingual, now).conditionFr, 'Neige faible');
  assert.match(statusText({ message:'Cached', fr:'En cache', updatedAt: now }, now + 12 * minute), /En cache.*il y a 12 min/);
  assert.match(statusText({ message: 'Cached', updatedAt: now }, now + 12 * minute), /Cached.*12 min ago/);
});

function harness(t, fetcher) {
  let time = now;
  t.mock.method(Date, 'now', () => time);
  const fetch = t.mock.method(globalThis, 'fetch', fetcher);
  const cache = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => cache.get(k) ?? null, setItem: (k,v) => cache.set(k,v),
  } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'localStorage', previous); else delete globalThis.localStorage; });
  const state = {};
  const start = () => createConditions((sun, sky) => Object.assign(state, { sun, sky }), (k, v) => state[k] = v);
  return { start, state, fetch, advance: minutes => { time += minutes * minute; } };
}

test('defaults and local time need no network, unavailable weather leaves time independent', async t => {
  const { start, state, fetch, advance } = harness(t, async () => { throw Error('offline'); });
  const update = start();
  update(defaults()); update(clean({ liveWeather: .5, liveTime: 1 }));
  assert.equal(fetch.mock.callCount(), 0);
  update({ ...weather, liveTime: 1 }); await settle();
  assert.match(state.liveWeather.message, /unavailable/); assert.ok(state.sun); assert.equal(state.sky, null);
  advance(4); update(weather); assert.equal(fetch.mock.callCount(), 1);
  advance(1); update(weather); await settle(); assert.equal(fetch.mock.callCount(), 2);
  update(defaults()); assert.equal(state.liveWeather, null); assert.equal(state.sun, null);
});

test('fresh cache survives reload, failed refresh is labelled, expired cache gives way to default snow', async t => {
  const { start, state, fetch, advance } = harness(t, async () => new Response(null, { status: 503 }));
  fetch.mock.mockImplementationOnce(async () => Response.json(observation(fixture(), now)));
  start()(weather); await settle(); assert.match(state.liveWeather.message, /Observed/);
  const update = start(); advance(8); update(weather);
  assert.match(state.liveWeather.message, /Cached/); assert.equal(fetch.mock.callCount(), 1);
  advance(7); update(weather); await settle();
  assert.match(state.liveWeather.message, /failed.*Cached/); assert.ok(state.sky);
  advance(105); update(weather); await settle();
  assert.equal(state.sky, null); assert.match(state.liveWeather.message, /unavailable/);
});

test('turning weather off aborts requests and ignores late observations', async t => {
  const late = Promise.withResolvers();
  const { start, state, fetch } = harness(t, () => late.promise);
  const update = start();
  update(weather); update(defaults());
  assert.ok(fetch.mock.calls[0].arguments[1].signal.aborted);
  late.resolve(Response.json(observation(fixture(), now))); await settle();
  assert.equal(state.sky, null); assert.equal(state.liveWeather, null);
});

test('optional feeds stay lazy, handle rapid toggles, and clear their status on disable', async () => {
  const params = { liveBuses: 0 }, events = [], messages = [];
  const module = Promise.withResolvers();
  const update = optionalLayer('liveBuses', () => { events.push('load'); return module.promise; },
    { params }, (_, s) => messages.push(s?.message));
  update(); assert.deepEqual(events, []);
  params.liveBuses = 1; update();
  params.liveBuses = 0; update();
  module.resolve(({ report }) => ({
    setEnabled(on) { events.push(on); report({ message: 'simulated' }); },
    update() { events.push('frame'); },
  }));
  await settle(); assert.deepEqual(events, ['load']);
  params.liveBuses = 1; update(); await settle(); update();
  assert.equal(messages.at(-1), 'simulated');
  params.liveBuses = 0; update(); update();
  assert.deepEqual(events, ['load', 'load', true, 'frame', false]);
  assert.equal(messages.at(-1), undefined);
});

test('weather edge cache shares one fixed station request and omits unrelated upstream fields', async t => {
  const { fetch } = harness(t, async () => Response.json(fixture()));
  const stored = new Map();
  globalThis.caches = { default: {
    match: key => stored.get(key.url)?.clone(),
    put: async (key, value) => stored.set(key.url, value),
  } };
  t.after(() => delete globalThis.caches);
  for (const query of ['?city=other', '?refresh=1']) {
    const request = new Request('https://example.org/live/weather' + query);
    const response = await onRequestGet({ request, waitUntil: () => {} });
    assert.deepEqual(await response.json(), { at: now, temp: -0.7, condition: 'Light Snow' });
    assert.match(response.headers.get('Cache-Control'), /s-maxage=600/);
  }
  assert.equal(fetch.mock.callCount(), 1);
  assert.match(fetch.mock.calls[0].arguments[0], /weather.gc.ca.*qc-147\?f=json$/);
});

test('one observation drives surfaces and grip, while clock changes only update the sky', async t => {
  const { createLiveSettings } = await import('../src/city/live.js');
  const { createSeason } = await import('../src/city/season.js');
  const { advance } = harness(t, async () => Response.json(observation(fixture(), now)));
  const params = defaults(), surfaces = [], statuses = new Map();
  const season = createSeason({ params, city: { setSeason: state => surfaces.push(state) } });
  const update = createLiveSettings({ season, params }, { status: (key, text) => statuses.set(key, text) }, () => {});
  update(); assert.equal(surfaces.length, 0);
  params.liveWeather = 1; update(); await settle();
  assert.equal(season.road, 'snow');
  assert.ok(season.drivingParams().grip < params.grip);
  assert.match(statuses.get('liveWeather'), /Chaussée enneigée · adhérence estimée/);
  setLanguage('en');
  assert.match(statuses.get('liveWeather'), /estimated grip/);
  setLanguage('fr');
  params.liveTime = 1; update(); advance(1); update();
  assert.equal(surfaces.length, 1);
  params.liveWeather = 0; update();
  assert.equal(season.drivingParams(), params);
  assert.equal(season.road, 'default');
  assert.equal(surfaces.length, 2);
  assert.equal(statuses.get('liveWeather'), '');
});

test('Sunny Montréal stays offline, supports independent overrides and restores winter', async t => {
  const { createLiveSettings } = await import('../src/city/live.js');
  const { createSeason } = await import('../src/city/season.js');
  const { fetch, advance } = harness(t, async () => Response.json(observation(fixture(), now)));
  const params = clean({ sunny: 1, grip: 13 }), surfaces = [], statuses = new Map();
  const season = createSeason({ params, city: { setSeason: state => surfaces.push(state) } });
  let sun, sky;
  const update = createLiveSettings({ season, params }, { status: (k,v) => statuses.set(k,v) },
    (position, sample) => { sun = position; sky = sample; });
  update();
  assert.ok(sun.y > .9 && sky.cloud === 0 && sky.density === 0 && !sky.rain && !sky.fog);
  assert.equal(season.road, 'dry');
  assert.equal(season.snowCover, 0);
  assert.equal(season.drivingParams().grip, 13 * 1.42);
  assert.equal(season.drivingParams().driftGrip, params.driftGrip * 1.42);
  assert.equal(params.grip, 13);
  assert.equal(statuses.get('liveWeather'), '');
  params.liveTime = 1;
  update();
  assert.ok(sun.y < 0);
  assert.equal(season.road, 'dry');
  assert.equal(surfaces.length, 1);
  assert.equal(fetch.mock.callCount(), 0);
  params.liveTime = 0;
  params.liveWeather = 1;
  update();
  await settle();
  assert.equal(season.road, 'snow');
  assert.ok(sun.y > .9);
  advance(121);
  update();
  await settle();
  assert.equal(season.road, 'dry');
  assert.match(statuses.get('liveWeather'), /indisponible.*Montréal au soleil/);
  params.liveWeather = params.sunny = 0;
  update();
  assert.equal(sun, null);
  assert.equal(sky, null);
  assert.equal(season.road, 'default');
  assert.equal(season.snowCover, 1);
  assert.equal(season.drivingParams(), params);
});

test('Sunny resets pending station weather and ignores a late result', async t => {
  const late = Promise.withResolvers();
  const { start, state, fetch } = harness(t, () => late.promise);
  const update = start();
  update(weather);
  update({ sunny: 1 });
  late.resolve(Response.json(observation(fixture(), now)));
  await settle();
  assert.ok(fetch.mock.calls[0].arguments[1].signal.aborted);
  assert.equal(state.sky.condition, 'Clear');
  assert.equal(state.liveWeather, null);
});
