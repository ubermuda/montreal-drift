import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, MeshBasicMaterial } from 'three';
import { createCar, STEP } from '../src/physics.js';
import { map, open } from './help/city.js';
import { createSolids } from '../src/city/solid.js';
import { terrain } from '../src/city/elevation.js';
import { position, along, across, panetGround } from '../src/city/panet-grade.js';
import { populateCourt, gateDepth } from '../src/city/panet-court.js';
import { panetPortals, panetCollision } from '../src/city/panet-portals.js';
import { panetPlans, addPanetBlock } from '../src/city/panet-block.js';
import { reservePanet, addPanet } from '../src/city/panet.js';
import { createParking } from '../src/city/parking.js';
import { PROP } from '../src/city/format.js';

const info=map.tiles.find(t=>t.file==='5_8.tile');
const ground=panetGround(terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer)));
const y=(t,d)=>ground(...position(t,d));
const courtCar=p=>p.type===PROP.CAR && Math.abs(across(info.x+p.x,info.z+p.z)+32.65)<.01
  && Math.abs(along(info.x+p.x,info.z+p.z)-84)<12;

test('Panet driveway lips drop to the gutter and the court grades away from the passage',()=>{
  for(const {t} of panetPortals){
    assert.ok(Math.abs(y(t,-4)-y(t,-3.55))<1e-6);
    assert.ok(y(t,-7)-y(t,-4)>.13);
    assert.ok(y(t+3,-4)-y(t+3,-3.55)>.13);
    for(let d=-33;d<0;d+=.1) assert.ok(Math.abs(y(t,d)-y(t,d+.1))<.012);
  }
  const t=panetPortals[0].t;
  assert.ok(Math.abs(y(t,-35)-y(t,-22)-.16)<1e-6);
});

test('Resident parking honours density, is owned by one tile and does not accumulate',()=>{
  const other=open(info),count=other.props.length;
  populateCourt(other,{file:'5_7.tile'});
  assert.equal(other.props.length,count);
  for (const density of [0,1]) {
    const tile=open(info);
    populateCourt(tile,info);
    populateCourt(tile,info);
    createParking({stops:[],junctions:[]},density)(tile,info.x,info.z);
    assert.equal(tile.props.filter(courtCar).length,3*density);
  }
});

test('Both recessed gates block cars from either side, leaving the court and passage floors clear',()=>{
  const tile=open(info), group=new Group(), material=new MeshBasicMaterial();
  const plans=panetPlans(info,tile);
  populateCourt(tile,info);
  reservePanet(tile,info);
  const geo=addPanet(group,info,tile,ground,material);
  assert.ok(geo.attributes.position.array.every(Number.isFinite));
  const solids=createSolids();
  addPanetBlock(group,info,plans,ground,solids,material);
  const body=solids.addTile(panetCollision(tile,info,plans),info.x,info.z);
  function probe(a,b){
    const [x,z]=position(...a), [u,v]=position(...b);
    const heading=Math.atan2(x-u,z-v), dx=u-x,dz=v-z;
    const car={...createCar(),x,z,heading,travel:heading,speed:18};
    const n=Math.ceil(Math.hypot(dx,dz)/(5*STEP));
    for(let i=1;i<=n;i++){
      const prev={...car};
      car.x=x+dx*i/n; car.z=z+dz*i/n;
      solids.move(car,prev,STEP);
      const hit=solids.takeHit();
      if (hit) return {kind:hit.kind,d:across(car.x,car.z)};
    }
  }
  for(const p of panetPortals) {
    const d=gateDepth(p);
    assert.ok(solids.indoors(...position(p.t,d)));
    for(const side of [-1,1]) {
      const hit=probe([p.t,side>0?0:p.rear],[p.t,d]);
      assert.equal(hit?.kind,'wall');
      assert.ok(Math.abs(side*(hit.d-d)-2.2)<.45,JSON.stringify(hit));
    }
  }
  for (const [a,b] of [[[74,-26],[94,-26]],[[83.91,-14],[83.91,-32]]]){
    assert.equal(probe(a,b),undefined);
    assert.equal(probe(b,a),undefined);
  }
  solids.removeTile(body);
  for (const p of panetPortals) assert.ok(!solids.indoors(...position(p.t,gateDepth(p))));
  group.dispatchEvent({type:"removed"});
  geo.dispose(); material.dispose();
});
