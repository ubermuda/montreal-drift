// Use PLAYWRIGHT and CHROMIUM as in check-city-panels.mjs. No Vite required.
// Two local origins, no external requests. Reproduce Old Forge's duplicate
// allow-origin headers with a silent PCM fixture and the browser's media stack.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';

const { chromium } = await import(`${process.env.PLAYWRIGHT ?? 'playwright-core'}/index.mjs`);
const source = readFileSync(new URL('../../src/city/radio-player.js', import.meta.url));
const app = createServer((req, res) => {
  if (req.url === '/player.js') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(source);
  } else {
    res.setHeader('Content-Type', 'text/html');
    res.end('<button>Play</button>');
  }
});
let base;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--mute-audio'] });
const silence = Buffer.alloc(44 + 16000 * 5);
silence.write('RIFF');
silence.writeUInt32LE(silence.length - 8, 4);
silence.write('WAVEfmt ', 8);
silence.writeUInt32LE(16, 16);
silence.writeUInt16LE(1, 20);
silence.writeUInt16LE(1, 22);
silence.writeUInt32LE(8000, 24);
silence.writeUInt32LE(16000, 28);
silence.writeUInt16LE(2, 32);
silence.writeUInt16LE(16, 34);
silence.write('data', 36);
silence.writeUInt32LE(silence.length - 44, 40);
const requests = [];
const fixture = createServer((req, res) => {
  requests.push([req.url, req.headers['sec-fetch-mode']]);
  res.writeHead(200, {
    'Access-Control-Allow-Origin': [base, '*'],
    'Content-Type': 'audio/wav',
    'Content-Length': silence.length,
  });
  res.end(silence);
});
try {
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  base = 'http://127.0.0.1:' + app.address().port;
  fixture.listen(0, '127.0.0.1');
  await once(fixture, 'listening');
  const origin = 'http://127.0.0.1:' + fixture.address().port;
  const page = await browser.newPage({ serviceWorkers: 'block' });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === origin || url.origin === base ? route.continue() : route.abort();
  });
  await page.goto(base + '/fixture');
  await page.evaluate(async origin => {
    const { createPlayer } = await import('/player.js');
    const audio = window.audio = new Audio();
    const player = window.player = createPlayer(audio, () => {});
    for (const station of player.stations) station.stream = origin + new URL(station.stream).pathname;
    document.querySelector('button').onclick = player.toggle;
  }, origin);
  assert.deepEqual(requests, []);
  await page.click('button');
  for (const station of ['global', 'piano', 'dub', 'minimal']) {
    if (station !== 'global') await page.evaluate(() => window.player.step(1));
    await page.waitForFunction(() => window.player.error || (!window.player.connecting && window.audio.currentTime > .25));
    assert.equal(await page.evaluate(() => window.player.error), '');
    assert.deepEqual(requests.at(-1), ['/listen/' + station + '/radio.mp3', 'no-cors']);
  }
  await page.click('button');
  assert.ok(await page.evaluate(() => window.audio.paused && !window.audio.hasAttribute('src')));
  // Control: the previous anonymous CORS request must fail on this same server.
  const rejected = await page.evaluate(async origin => {
    const control = new Audio();
    control.crossOrigin = 'anonymous';
    control.src = origin + '/control.wav';
    return control.play().then(() => false, () => true);
  }, origin);
  assert.deepEqual(requests.at(-1), ['/control.wav', 'cors']);
  assert.ok(rejected);
  console.log(requests);
} finally {
  app.close();
  fixture.close();
  await browser.close();
}
