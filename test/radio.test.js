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

test('local picker only accepts local files and waits for play', () => {
  const { player, audio, active } = setup();
  assert.equal(player.add('Bad', ['remote.mp3', new File([], 'list.m3u8')]), false);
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
  player.select(player.stations.findIndex(s => s.name === 'Jazz'));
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

test('live tuning waits for play, cycles while active, stops and releases the stream', () => {
  const { player, audio } = setup();
  assert.equal(player.station.name, 'Old Forge Global');
  player.remove();
  player.step(-1);
  assert.equal(audio.src, undefined);
  player.toggle();
  assert.equal(audio.crossOrigin, undefined);
  assert.equal(audio.src, 'https://radio.oldforge.tech/listen/minimal/radio.mp3');
  assert.equal(player.connecting, true);
  audio.readyState = 4;
  audio.onplaying();
  assert.equal(player.connecting, false);
  for (const id of ['global', 'piano', 'dub', 'minimal']) {
    player.step(1);
    assert.equal(audio.src, 'https://radio.oldforge.tech/listen/' + id + '/radio.mp3');
  }
  player.toggle();
  assert.equal(audio.src, '');
  player.step(1);
  assert.equal(audio.src, '');
  player.dispose();
});

test('live timeout, disconnect and retry never auto-reconnect or start a stream from files', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const { player, audio, active } = setup();
  player.toggle();
  t.mock.timers.tick(15000);
  assert.match(player.error, /15 seconds/);
  assert.equal(audio.src, '');
  player.toggle();
  audio.readyState = 4;
  audio.onplaying();
  t.mock.timers.tick(20000);
  assert.equal(player.playing, true);
  audio.ended = true;
  audio.onended();
  assert.equal(player.playing, false);
  assert.match(player.error, /stream ended/);
  player.add('Mix', [file('local')]);
  player.toggle();
  assert.equal(active.size, 1);
  player.select(0);
  assert.equal(active.size, 0);
  assert.equal(audio.src, '');
  assert.equal(player.playing, false);
});

test('browser media failures give specific recovery steps without guessing region or HTTP status', () => {
  const { player, audio } = setup();
  for (const [code, message] of [[1, /interrupted/], [2, /Network error/], [3, /decode/], [4, /source/], [0, /Couldn’t play this stream/]]) {
    player.toggle();
    assert.equal(player.error, '');
    audio.error = { code, message: 'HTTP 451' };
    audio.paused = true;
    audio.onpause();
    audio.onerror();
    assert.match(player.error, message);
    assert.doesNotMatch(player.error, /451|UK|region|legal|CORS/);
    assert.equal(player.playing, false);
    assert.equal(player.connecting, false);
    assert.equal(audio.src, '');
    assert.equal(audio.crossOrigin, undefined);
  }
});

test('play rejections identify blocked playback, and successful retries clear local errors', async () => {
  const { player, audio } = setup();
  const play = audio.play;
  audio.play = () => Promise.reject(new DOMException('', 'NotAllowedError'));
  player.toggle();
  await Promise.resolve();
  assert.match(player.error, /Allow audio/);
  player.add('Mix', [file('local')]);
  audio.play = () => Promise.reject(new DOMException('', 'NotSupportedError'));
  player.toggle();
  await Promise.resolve();
  assert.match(player.error, /track or format/);
  audio.play = play;
  player.toggle();
  assert.equal(player.error, '');
  assert.equal(player.playing, true);
  player.dispose();
});
