import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { map, open, here } from './help/city.js';
import { createCar, copyCar, step, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { createSolids } from '../src/city/solid.js';
import { createFuel } from '../src/city/fuel.js';
import { loadFuelSearch } from '../src/city/fuel-search.js';
import { loadFuel } from '../src/city/fuel-inventory.js';
import { loadStores } from '../src/city/store-inventory.js';
import data from '../src/city/fuel.json' with {type:'json'};
import { outside } from '../src/city/plain.js';
import { PROP } from '../src/city/format.js';

const sites=Object.values(data.sites).filter(s=>s.roof);
const ontario=data.sites['way:345473071'], verdun=data.sites['node:798956276'];
const blank=()=>({props:[],streets:[],ringSizes:[],corners:[]});

test('fuel extends the original business rows, including merged convenience stores',async()=>{
  const stores=await loadStores();
  const rows=await loadFuel(stores);
  const index=await loadFuelSearch();
  assert.equal(index,await loadFuelSearch());
  assert.deepEqual(index,rows.map(({id,name,brand,address,area,x,z,kind})=>({id,name,brand,address,area,x,z,kind})));
  const byId=new Map(stores.map(r=>[r.id,r]));
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  assert.ok(rows.length>=214);
  assert.ok(rows.some(r=>r.storeType==='convenience'));
  assert.equal(rows.filter(r=>r.components.some(c=>c.id==='fuel-roof')).length,sites.length);
  for(const row of rows) {
    const old=byId.get(row.id);
    for (const key of ['name','brand','area','address','x','z']) assert.equal(row[key],old[key]);
    assert.ok(old.sources.every(s=>row.sources.includes(s)));
    assert.equal(row.kind,'fuel');
    assert.ok(row.components.every(c=>!c.id.startsWith('fuel-') || c.confidence==='Estimated' || c.id==='fuel-pumps'));
  }
  const detailed=rows.find(r=>r.sources.includes('https://www.openstreetmap.org/node/798956276'));
  assert.equal(detailed.name,'Esso');
  assert.equal(detailed.components.find(c=>c.id==='fuel-pumps').evidence.length,5);
  assert.ok(rows.find(r=>r.id==='store:osm:way:345473071').sources.some(s=>s.includes('esso.ca')));
});

test('one geometry owner per canopy, with no real shop names or live prices',()=>{
  assert.equal(new Set(sites.map(s=>s.roof)).size,sites.length);
  const labels=new Set(['essoufflé','pétro canard','chiale','ultra mare','coule tard','coûte gros','pneu canadien','mou bile','harnaque','son hic','gaz donc']);
  for (const site of sites) {
    assert.ok(labels.has(site.label));
    for (const [x,z] of site.islands) assert.ok(outside(site.outline,x,z)<0);
    assert.ok(!('price' in site));
  }
  const fuel=createFuel(), group=new Group();
  let rings=0;
  for(const info of map.tiles) {
    const tile=blank();
    const g=fuel.add(group,info,tile,(x,z)=>30+.03*x-.02*z);
    if (!g) continue;
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.position.count/3<4000);
    assert.ok(g.attributes.glow.array.some(v=>v>.9));
    assert.equal(tile.corners.length,tile.ringSizes.length*8);
    rings+=tile.ringSizes.length;
    g.dispose();
  }
  assert.equal(rings,sites.reduce((n,s)=>n+s.islands.length+Number(!!s.sign),0));
});

function drive(site,mid,sign,withIsland=false) {
  const fuel=createFuel(), solids=createSolids(), group=new Group(), tiles=[];
  const [x,z]=mid;
  for (const info of map.tiles.filter(t=>Math.hypot(x-t.x,z-t.z)<230)) {
    const tile=here(info) ? open(info) : blank();
    fuel.reserve(tile,info);
    fuel.add(group,info,tile,()=>0);
    tiles.push(solids.addTile(tile,info.x,info.z));
  }
  for (const [a,b] of site.islands) assert.ok(solids.indoors(a,b));
  if (site.sign) assert.ok(solids.indoors(...site.sign));
  const dx=Math.cos(site.angle)*sign, dz=Math.sin(site.angle)*sign;
  const heading=Math.atan2(-dx,-dz);
  const car={...createCar(),x:x-dx*7,z:z-dz*7,heading,travel:heading,speed:28};
  const prev=createCar(), p=defaults();
  for (let i=0;i<240;i++) {
    copyCar(prev,car);
    step(car,{steer:0,throttle:car.speed<27 ? 1 : 0,brake:0,drift:false},p);
    solids.move(car,prev,STEP);
    assert.ok(!solids.indoors(car.x,car.z));
  }
  const distance=(car.x-x)*dx+(car.z-z)*dz;
  if (withIsland) assert.ok(distance<0,'hit island');
  else assert.ok(distance>5,'clear aisle '+distance);
  for (const t of tiles) solids.removeTile(t);
  for (const [a,b] of site.islands) assert.ok(!solids.indoors(a,b));
}

test('drive under both roofs in both directions, strike an island and unload collisions',()=>{
  for (const direction of [-1,1]) {
    drive(ontario,[586.67,-2002.86],direction);
    drive(verdun,[-601.44,4275.65],direction);
    drive(ontario,ontario.islands[1],direction,true);
  }
});

test('the canopy straddles tiles and clears blocking tree and parked proxies on both sides',()=>{
  const fuel=createFuel();
  for (const [x,z] of [[589,-2002],[588,-1999]]) {
    const t=map.tiles.find(t=>Math.abs(x-t.x)<125 && Math.abs(z-t.z)<125);
    const tile=blank();
    tile.props=[PROP.CAR,PROP.BARE_TREE,PROP.HYDRANT].map(type=>({type,x:x-t.x,z:z-t.z}));
    fuel.reserve(tile,t);
    assert.deepEqual(tile.props.map(p=>p.type),[PROP.HYDRANT]);
  }
});
