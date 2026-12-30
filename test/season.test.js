import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeason, estimateSeason } from '../src/city/season.js';
import { defaults } from '../src/params.js';
import { createCar, step } from '../src/physics.js';
import { createSurface } from '../src/city/surface.js';

const sample = (condition, temp, month = 1) => ({ at: Date.UTC(2026, month - 1, 15), condition, temp });
const weather = [sample('Clear', 24, 7), sample('Light Rain', 12), sample('Snow Showers', -4), sample('Freezing Rain', -1)];

test('station conditions estimate pavement, thaw and local autumn colour', () => {
  assert.deepEqual(weather.map(w => estimateSeason(w).road), ['dry', 'wet', 'snow', 'ice']);
  assert.equal(estimateSeason(sample('Ice Pellets', 1)).road, 'ice');
  assert.equal(estimateSeason(sample('Drizzle', -1)).road, 'ice');
  assert.equal(estimateSeason(sample('Clear', 0)).snowCover, .5);
  assert.equal(estimateSeason(sample('Clear', 24, 7)).snowCover, 0);
  const at = Date.UTC(2026, 8, 1, 2);
  assert.equal(estimateSeason({ ...weather[0], at }).foliage, 0);
  assert.equal(estimateSeason({ ...weather[0], at: at + 86400000 }).foliage, 1);
});

test('identical steering runs progressively wider on wet pavement, snow and ice', () => {
  const params = defaults();
  const saved = { ...params };
  const season = createSeason({ params, city: { setSeason() {} } });
  for (const drift of [false, true]) {
    const slips = weather.map(w => {
      season.setWeather(w);
      const car = { ...createCar(), speed: 60 };
      for (let i = 0; i < 80; i++) step(car, { steer: 1, throttle: 0, brake: 0, drift }, season.drivingParams());
      return car.heading - car.travel;
    });
    for (let i = 1; i < slips.length; i++) assert.ok(slips[i] > slips[i - 1]);
  }
  assert.deepEqual(params, saved);
  const view = season.drivingParams();
  params.grip = 8;
  assert.equal(view.grip, 8 * season.gripMultiplier);
  assert.equal(view.topSpeed, params.topSpeed);
  season.setWeather(null);
  assert.equal(season.drivingParams(), params);
});

test('tile and bridge shaders share weather through recompilation and offline reset', () => {
  const surface = createSurface();
  function compile(material) {
    const shader = { vertexShader: '', fragmentShader: '', uniforms: {} };
    material.onBeforeCompile(shader);
    return shader.uniforms.season.value;
  }
  const uniform = compile(surface);
  const season = createSeason({ city: surface, params: defaults() });
  season.setWeather(weather[1]);
  assert.deepEqual(uniform.toArray(), [0, 1, 0, 0]);
  assert.equal(compile(surface.deckMaterial), uniform);
  season.setWeather(weather[3]);
  assert.equal(uniform.z, 1);
  for (const missing of [null, { ...weather[0], temp: NaN }, {}]) {
    season.setWeather(missing);
    assert.deepEqual(uniform.toArray(), [1, 0, 0, 0]);
    assert.equal(season.snowCover, 1);
    assert.equal(season.gripMultiplier, 1);
  }
});
