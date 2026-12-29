import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog } from '../src/city/catalog.js';
import { LANDMARKS } from '../src/city/landmarks.js';
import { transit } from '../src/city/transit/network.js';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

test('the gallery covers every custom model with distinct preview links', () => {
  const { landmarks } = JSON.parse(readFileSync('public/city/map.json'));
  const contributions = readdirSync('buildings').filter(slug => existsSync('buildings/' + slug + '/building.json'));
  const entries = catalog(landmarks, [...transit, ...contributions.map(slug => ({ slug }))]);
  assert.equal(new Set(entries.map(b => b.slug)).size, entries.length);
  assert.equal(entries.length, landmarks.length + transit.length + contributions.length + 1);
  assert.ok(entries.find(e => e.slug === 'place-des-arts').steps);
  for (const { landmark, info } of entries.filter(b => b.landmark)) {
    assert.ok(LANDMARKS[landmark.model]);
    assert.notEqual(info.name, landmark.model);
  }
});
