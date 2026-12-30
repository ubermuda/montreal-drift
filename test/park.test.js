import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { map, open } from './help/city.js';
import { createPark } from '../src/city/park.js';
import { loadOutdoorRows } from '../src/city/park-inventory.js';
import { drape } from '../src/city/elevation.js';
import { createSolids } from '../src/city/solid.js';
import { createCar, copyCar, step, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { UNIT } from '../src/city/format.js';
import data from '../src/city/la-fontaine.json' with { type:'json' };

const base = () => 35;
const park = createPark(base,data);
const sites = map.tiles.filter(t => data.tiles[t.file]);

test('park land replaces the same area, keeping streets, sidewalks and buildings intact', () => {
  assert.equal(sites.length,14);
  for (const info of sites) {
    const tile = open(info);
    const retained = () => {
      const ids = [];
      for (let i=0; i<tile.index.length; i+=3) {
        const kind = tile.verts[tile.index[i]*4+3] >> 8;
        if (kind < 2 || kind >= 16) ids.push(...tile.index.slice(i,i+3));
      }
      return ids;
    };
    const old = retained();
    park.apply(tile,info);
    assert.deepEqual(retained(),old);
    const {verts:v,index} = tile;
    assert.equal(park.ground.spacing(info.x,info.z),10);
    assert.ok(index.every(i => i < v.length/4));
    let area = 0;
    for (let i=0; i<index.length; i+=3) {
      const a=index[i]*4,b=index[i+1]*4,c=index[i+2]*4;
      const k = v[a+3] >> 8;
      if (k===5 || k>=16) continue;
      area += ((v[b+2]-v[a+2])*(v[c]-v[a])-(v[b]-v[a])*(v[c+2]-v[a+2]))/(2*UNIT**2);
    }
    assert.ok(Math.abs(area-62500)<125, info.file+' '+area);
    assert.ok(tile.props.every(p => Math.abs(p.x)<=125 && Math.abs(p.z)<=125));
  }
});

test('basins, draped paths and driving use matching elevations, with a base fallback', () => {
  assert.equal(createPark(base,null).ground,base);
  assert.equal(park.ground(0,0),35);
  assert.equal(park.ground(-40,-2720),32.1);
  assert.equal(park.ground(140,-2540),29.5);
  const info = sites.find(t=>t.file==='0_10.tile'), tile=open(info);
  park.apply(tile,info);
  const {data:v,faces} = drape(tile.verts,tile.index,info.x,info.z,park.ground);
  for (let i=0; i<faces.length; i+=3) {
    const a=faces[i]*5,b=faces[i+1]*5,c=faces[i+2]*5;
    if (v[a+3]>>8 !== 4) continue;
    const at = k => (v[a+k]+v[b+k]+v[c+k])/(3*UNIT);
    assert.ok(Math.abs(at(1)-park.ground(info.x+at(0), info.z+at(2))) < .001);
  }
});

test('drive across the timber span, collide with its rails and unload them', () => {
  const info = sites.find(t=>t.file==='0_10.tile'), tile=open(info);
  park.apply(tile,info);
  const geometry = park.crossings(new Group(),info,tile,park.ground);
  const solids = createSolids(), owner=solids.addTile(tile,info.x,info.z);
  const [[x,z],[u,v]] = data.bridges[1], heading=Math.atan2(x-u,z-v);
  function drive(angle) {
    const car = {...createCar(),x,z,heading:angle,travel:angle,speed:22};
    const prev=createCar(), p=defaults();
    for(let i=0;i<2.5/STEP;i++) {
      copyCar(prev,car);
      step(car,{throttle:1,brake:0,steer:0,drift:false},p);
      solids.move(car,prev,STEP);
    }
    return car;
  }
  assert.ok(drive(heading).z < v);
  const rail = [x+2.2*Math.cos(heading),z-2.2*Math.sin(heading)];
  assert.ok(solids.indoors(...rail));
  assert.ok(drive(heading-.35).x < u+2.2);
  solids.removeTile(owner);
  assert.ok(!solids.indoors(...rail));
  geometry.dispose();
});

test('Compendium extends the existing Plateau lead with attributed estimates',async()=>{
  const [row] = await loadOutdoorRows();
  assert.equal(row.id,'lead:L678');
  assert.ok(row.sources.some(s=>s.includes('ODbL')));
  assert.ok(row.components.every(c=>c.confidence==='Estimated'));
});
