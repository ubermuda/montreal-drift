import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Vector3 } from 'three';
import { createCar, STEP } from '../src/physics.js';
import { createSolids } from '../src/city/solid.js';
import { terrain } from '../src/city/elevation.js';
import { createBixi, displayedBikes } from '../src/city/bixi.js';
import { offline, parseBixi, project, readBixi } from '../src/city/bixi-feed.js';
import { loadBixi } from '../src/city/bixi-inventory.js';
import { createLiveBixi } from '../src/city/live-bixi.js';

const map = JSON.parse(readFileSync('public/city/map.json'));
const height = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const sample = offline.stations.find(s => s.id === '26');
const info = map.tiles.find(t => t.file === sample.file);
const feed = (updatedAt, bikes = 2) => [
  {station_id:sample.id, name:sample.name, short_name:sample.code, lat:sample.lat, lon:sample.lon, capacity:27},
  {station_id:sample.id, is_installed:1, is_renting:1, is_returning:1,
    num_bikes_available:bikes, num_docks_available:17, last_reported:updatedAt/1000},
].map(row => ({ last_updated:updatedAt/1000, data:{stations:[row]} }));

test('offline BIXI IDs, projections and availability are sourced independently of model estimates', async () => {
  const rows = await loadBixi();
  assert.equal(new Set(rows.map(s=>s.id)).size, rows.length);
  assert.ok(rows.length >= 250);
  for (const s of offline.stations) {
    const r = rows.find(r=>r.id==='bixi:'+s.id);
    assert.equal(r.provenance.station_id,s.id);
    assert.equal(r.provenance.docks,s.docks);
    assert.equal(r.provenance.mode,'snapshot');
    const p = project(s.lat,s.lon);
    assert.ok(Math.hypot(p.x-r.x,p.z-r.z)<0.03);
    assert.ok(r.sources.some(s=>s.includes('gbfs.velobixi.com')));
    if (!s.dock) { assert.equal(r.presence,'Absent'); continue; }
    assert.ok(Math.hypot(s.dock[0]-s.x,s.dock[1]-s.z)<12.01);
    assert.ok(displayedBikes(s)<=Math.min(s.dock[3],s.bikes));
    assert.equal(r.components[1].confidence,'Estimated');
  }
  assert.equal(displayedBikes({...sample,bikes:0}),0);
  assert.equal(displayedBikes({...sample,active:false}),0);
});

test('every placed rack loads on its grade, blocks the matching ground and releases its tile', () => {
  const solids = createSolids(), layer = createBixi(null,height,1,solids,new Set());
  let checked = 0;
  for (const file of new Set(offline.stations.map(s=>s.file))) {
    const t = map.tiles.find(t=>t.file===file), group = new Group();
    layer.add(group,t,[]);
    group.position.set(t.x,0,t.z);
    group.updateMatrixWorld(true);
    for (const rack of group.children) {
      const s = offline.stations.find(s=>'bixi:'+s.id===rack.name);
      const [x,z,,n] = s.dock;
      assert.ok(solids.indoors(x,z));
      const near = rack.levels[0].object;
      assert.ok(near.children.length<=1);
      const bikes = near.children[0];
      assert.equal(bikes?.count ?? 0,displayedBikes(s));
      assert.ok((near.geometry.attributes.position.count + (bikes ? bikes.count*bikes.geometry.attributes.position.count : 0))/3 < 3200);
      for (const u of [-1,1]) for (const v of [-1,1]) {
        const p = new Vector3(u*(0.45+n*0.37),0,v*0.89).applyMatrix4(rack.matrixWorld);
        assert.ok(Math.abs(p.y-height(p.x,p.z))<0.1,s.name);
      }
      checked++;
    }
    layer.drop(t);
    assert.equal(group.children.length,0);
    for (const s of offline.stations.filter(s=>s.file===file && s.dock)) assert.ok(!solids.indoors(...s.dock));
  }
  assert.equal(checked,offline.stations.filter(s=>s.active && s.dock).length);
});

test('a rack stops a car from either side, excludes tractor passes and leaves no phantom wall', () => {
  const [x,z,a] = sample.dock, c = Math.cos(a), d = Math.sin(a);
  for (const scale of [1,2]) {
    const solids = createSolids(scale), run = {x:x*scale,z:z*scale,dx:1,dz:0,length:15}, walks = new Set([run]);
    const layer = createBixi(null,height,scale,solids,walks);
    layer.add(new Group(),info,[run]);
    assert.equal(walks.size,0);
    for (const side of [-1,1]) {
      const car = createCar(), yaw = a+(side<0 ? Math.PI : 0);
      const at = distance => ({ x:x*scale+d*distance*side, z:z*scale+c*distance*side });
      Object.assign(car,at(1.6),{ speed:35, heading:yaw, travel:yaw });
      solids.move(car,at(5),STEP);
      assert.equal(solids.takeHit()?.kind,'wall');
    }
    layer.replace([]);
    assert.ok(!solids.indoors(x*scale,z*scale));
    assert.ok(walks.has(run));
    layer.drop(info);
  }
});

test('GBFS reads each count, expires cache, rejects stale data and keeps moved stations off old racks', async () => {
  let time = offline.updatedAt, calls = 0;
  const pair = feed(time);
  const options = { now:()=>time, storage:{setItem(k,v){this[k]=v;},getItem(k){return this[k];}},
    fetcher:async url=>{ calls++;return {ok:true,json:async()=>pair[Number(url.includes('status'))]}; } };
  const current = await readBixi(options);
  assert.equal(current.mode,'live');
  assert.equal(current.stations[0].docks,17);
  assert.equal(current.stations[0].bikes,2);
  assert.deepEqual(current.stations[0].dock,sample.dock);
  assert.equal((await readBixi(options)).mode,'cached');
  assert.equal(calls,2);
  pair[0].data.stations[0].lon+=0.001;
  assert.ok(!parseBixi(pair,time,'live').stations[0].dock);
  time += 10*60000;
  assert.throws(()=>parseBixi(pair,time,'live'));
  options.fetcher = async()=>{throw Error('offline');};
  assert.equal((await readBixi(options)).mode,'cached');
  time += 7*3600000;
  assert.equal(await readBixi(options),offline);
});

test('live switch reports nearby counts and ignores late replies after disable', async () => {
  const events = [], changes = [];
  let resolve;
  const live = createLiveBixi({city:{bixi:{replace:s=>changes.push(s)}},report:e=>events.push(e),
    read:()=>new Promise(done=>{resolve=done;})});
  live.update(sample,100);
  assert.equal(changes.length,0);
  const wait = live.setEnabled(true);
  const current = parseBixi(feed(offline.updatedAt),offline.updatedAt,'live');
  resolve(current); await wait;
  live.update(sample,1);
  assert.match(events.at(-1).message,/2 bikes · 17 docks/);
  live.update(sample,61);
  live.setEnabled(false);
  resolve(current); await Promise.resolve();
  assert.equal(changes.at(-1),offline.stations);
  assert.equal(events.at(-1).state,'off');
});

test('a regular-season-only station needs same-position GBFS service to add bikes and collision geometry', async () => {
  const { regularNetwork } = await import('../src/city/bixi-feed.js');
  const regular = await regularNetwork();
  const s = regular.stations.find(r=>r.dock && !offline.stations.some(w=>w.id===r.id));
  const row = (await loadBixi()).find(r=>r.id==='bixi:'+s.id);
  assert.equal(row.presence,'Absent');
  assert.equal(row.provenance.active,false);
  assert.match(row.provenance.season,/archive/);
  const pair = feed(offline.updatedAt,6);
  for (const f of pair) f.data.stations[0].station_id = s.id;
  Object.assign(pair[0].data.stations[0],{lat:s.lat,lon:s.lon,name:s.name,capacity:s.capacity});
  const fresh = parseBixi(pair,offline.updatedAt,'live',regular.stations);
  const solids = createSolids(), layer = createBixi(null,height,1,solids,new Set());
  const t = map.tiles.find(t=>t.file===s.file), group = new Group();
  layer.add(group,t,[]);
  assert.ok(!solids.indoors(...s.dock));
  layer.replace(fresh.stations,{x:s.dock[0],z:s.dock[1]});
  assert.ok(!solids.indoors(...s.dock));
  layer.replace(fresh.stations);
  assert.ok(solids.indoors(...s.dock));
  assert.equal(group.children[0].name,row.id);
  assert.ok(group.children[0].levels[0].object.children[0].count>0);
  layer.replace(offline.stations);
  assert.ok(!solids.indoors(...s.dock));
  layer.drop(t);
});

test('rate limits, malformed counts and unusable storage fall back to the packaged winter data', async () => {
  const storage = { getItem(){throw Error();}, setItem(){throw Error();} };
  assert.equal(await readBixi({storage,fetcher:async()=>({ok:false,status:429})}),offline);
  const invalid = feed(offline.updatedAt,-1);
  assert.throws(()=>parseBixi(invalid,offline.updatedAt,'live'));
});
