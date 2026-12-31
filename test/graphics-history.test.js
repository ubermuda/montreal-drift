import assert from 'node:assert/strict';
import test from 'node:test';
import { graphicsHistory, creationReason, environment } from '../src/city/graphics-history.js';

function store() {
  const data = new Map();
  return {data, setItem:(key,x) => data.set(key,x), getItem:key => data.get(key), removeItem:key => data.delete(key)};
}

test('a failed restart keeps the preceding loss, expires entries independently and honours clear across tabs', () => {
  const storage = store();
  let time = Date.now();
  const open = () => graphicsHistory(storage, () => time);
  const first = open();
  const loss = first.loss({tiles:51,viewMetres:480});
  time += 1000;
  first.restored(loss,true);
  time += 1000;
  open().blocked({reason:'unknown'});
  time += 1000;
  open().blocked({reason:'blocked'});
  const [blocked,previous] = open().entries();
  assert.equal(blocked.reason,'blocked');
  assert.deepEqual(previous,{phase:'loss',time:loss,tiles:51,viewMetres:480,restoration:'restored',restoreDelaySec:1});
  assert.equal(storage.data.size,2);
  time = loss+7*86400000;
  assert.deepEqual(first.entries(),[blocked]);
  open().clear();
  first.restored(loss,true);
  assert.deepEqual(first.entries(),[]);
  assert.equal(storage.data.size,0);
});

test('a different tab cannot overwrite a more recent graphics loss on recovery', () => {
  const storage = store();
  const a = graphicsHistory(storage,()=>10), b = graphicsHistory(storage,()=>20);
  const older = a.loss({});
  const latest = b.loss({});
  b.restored(older,true);
  assert.equal(b.entries()[0].restoration,'unconfirmed');
  b.restored(latest,false);
  assert.equal(b.entries()[0].restoration,'failed');
});

test('only allowlisted, bounded fields survive storage and re-reading', () => {
  const storage = store(), history = graphicsHistory(storage);
  const ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/123.45.6.7 Edg/124.5.6.7 SECRET';
  const device = environment(ua);
  assert.deepEqual(device,{browser:'Edge',major:124,os:'Windows'});
  assert.equal(creationReason('blocked by policy SECRET'),'blocked');
  assert.equal(creationReason('unknown driver details SECRET'),'unknown');
  history.loss({...device,build:'city-AB12_3-x.js',frameMs:Array(30).fill(17),gpsOpen:true,dots:.7,
    radioOpen:'SECRET',canvasHeight:-4,x:17,z:20,address:'SECRET',error:'SECRET',renderer:'SECRET'});
  const [[key,raw]] = storage.data;
  assert.doesNotMatch(raw,/SECRET|address|renderer|"x"|"z"/);
  assert.ok(raw.length < 2048);
  storage.setItem(key, JSON.stringify({...JSON.parse(raw), reason:'SECRET', url:'SECRET', build:'SECRET'}));
  const [record] = history.entries();
  assert.doesNotMatch(JSON.stringify(record),/SECRET/);
  assert.equal(record.dots,.7);
  assert.equal(record.gpsOpen,true);
  assert.deepEqual(record.frameMs,Array(12).fill(15));
  storage.setItem(key,'{');
  assert.deepEqual(history.entries(),[]);
  storage.setItem(key,'x'.repeat(2049));
  assert.deepEqual(history.entries(),[]);
});

test('storage unavailable or full still allows review and deletion', () => {
  const fail = () => { throw new Error('disabled'); };
  for (const storage of [undefined,{getItem:fail,setItem:fail,removeItem:fail}]) {
    const history = graphicsHistory(storage);
    history.blocked({low:true});
    assert.ok(history.temporary());
    assert.equal(history.entries()[0].low,true);
    history.clear();
    assert.deepEqual(history.entries(),[]);
  }
});
