import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../src/params.js';
import { applyVolume, createPlayer } from '../src/city/radio-player.js';

const file = name => new File([], name + '.wav');
function setup() {
  const active = new Set();
  const audio = {
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; },
    removeAttribute() { this.src = ''; },
    load() { this.error = null; this.ended = false; },
  };
  const player = createPlayer(audio, () => {}, {
    createObjectURL(f) { assert.equal(active.size, 0); active.add(f); return 'blob:' + f.name; },
    revokeObjectURL() { assert.equal(active.size, 1); active.clear(); },
  });
  return { player, audio, active };
}

test('radio only accepts local files and waits for play', () => {
  const { player, audio, active } = setup();
  assert.equal(player.add('Bad', ['remote.mp3', new File([], 'list.m3u8')]), false);
  player.toggle();
  player.step(1);
  player.add('  Jazz ', [file('a'), file('b')]);
  assert.equal(player.station.name, 'Jazz');
  player.step(-1);
  assert.equal(active.size, 0);
  player.toggle();
  assert.equal(audio.src, 'blob:b.wav');
  audio.ended = true;
  audio.onended();
  assert.equal(audio.src, 'blob:a.wav');
  player.add('', [file('c')]);
  assert.equal(active.size, 0);
  assert.equal(player.station.name, 'Station 2');
  player.toggle();
  player.select(0);
  assert.equal(audio.src, 'blob:a.wav');
  player.remove();
  assert.equal(active.size, 0);
  player.toggle();
  player.dispose();
  assert.equal(active.size, 0);
  assert.equal(player.stations.length, 0);
});

test('shuffle preserves current playback, visits all tracks and supports back', () => {
  const { player, audio } = setup();
  player.add('Mix', ['a','b','c','d'].map(file));
  player.choose(2);
  player.mix();
  assert.equal(audio.src, 'blob:c.wav');
  const seen = new Set();
  for (let i = 0; i < 4; ++i) {
    seen.add(player.track);
    player.step(1);
  }
  assert.equal(seen.size, 4);
  player.step(-1);
  assert.equal(player.track, [...seen].at(-1));
  player.mix();
  assert.equal(player.track, [...seen].at(-1));
});

test('late play failures are ignored and a decode failure stops without looping', async () => {
  const { player, audio, active } = setup();
  player.add('Mix', [file('a'), file('b')]);
  audio.play = () => Promise.reject(new Error());
  player.toggle();
  audio.play = () => Promise.resolve();
  player.step(1);
  await Promise.resolve();
  assert.equal(player.playing, true);
  audio.error = {};
  audio.onerror();
  assert.equal(player.playing, false);
  assert.ok(player.error);
  assert.equal(active.size, 0);
});

test('local volume uses the tuning default, supports independent mute and honours zero', () => {
  const audio = {};
  applyVolume(audio, defaults().radioVolume, false);
  assert.deepEqual(audio, { volume: .6, muted: false });
  applyVolume(audio, 25, true);
  assert.deepEqual(audio, { volume: .25, muted: true });
  applyVolume(audio, 0, false);
  assert.equal(audio.muted, true);
});
