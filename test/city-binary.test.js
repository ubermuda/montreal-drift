import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { cityBinary } from '../src/city/binary.js';

const raw = Uint8Array.of(0,255,13,10,0,17);
const url = '/drift/assets/montreal-test.bin';

test('production decodes packed city bytes exactly in a single request',async t => {
  const requests = [];
  t.mock.method(globalThis,'fetch',async path => {
    requests.push(path);
    return new Response(gzipSync(raw));
  });
  assert.deepEqual(new Uint8Array(await cityBinary(url,true)),raw);
  assert.deepEqual(requests,[url+'.packed']);
});

test('missing or corrupt packed city data falls back to the raw file',async t => {
  const requests = [];
  const packed = [new Response(null,{status:404}),new Response('incomplete')];
  t.mock.method(globalThis,'fetch',async path => {
    requests.push(path);
    return path === url ? new Response(raw) : packed.shift();
  });
  for (let i=0;i<2;i++) assert.deepEqual(new Uint8Array(await cityBinary(url,true)),raw);
  assert.deepEqual(requests,[url+'.packed',url,url+'.packed',url]);
});

test('development reads raw assets and a missing source is an error',async t => {
  const requests = [];
  t.mock.method(globalThis,'fetch',async path => {
    requests.push(path);
    return new Response(null,{status:503});
  });
  await assert.rejects(cityBinary(url,false),/503/);
  assert.deepEqual(requests,[url]);
});
