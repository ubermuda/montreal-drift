import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, MeshBasicMaterial } from 'three';
import { map, open } from './help/city.js';
import { createCar, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { terrain } from '../src/city/elevation.js';
import { driveCar, seatCar, contact } from '../src/city/contact.js';
import { createSolids } from '../src/city/solid.js';
import { applyFurniture } from '../src/city/furniture-tiles.js';
import { gateDepth, populateCourt } from '../src/city/panet-court.js';
import { panetCollision,panetPortals } from '../src/city/panet-portals.js';
import { panetPlans, addPanetBlock } from '../src/city/panet-block.js';
import { reservePanet, addPanet } from '../src/city/panet.js';
import { fixtures, joins, secondaryJoins } from '../src/city/panet-layout.js';
import { along, across, position, panetGround, c, s } from '../src/city/panet-grade.js';

const base=terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const ground=panetGround(base);
const y=(t,d)=>ground(...position(t,d));

test('Panet retains the measured descent, drainage and flush crossings',()=>{
  assert.ok(Math.abs(y(0,0)-y(240,0)-1.40)<1e-6);
  assert.ok(y(60,0)>y(60,3.55));
  for (const side of [-1,1]) {
    assert.ok(y(60,side*4)-y(60,side*3.55)>.13);
    assert.ok(Math.abs(y(8,side*4)-y(8,0))<1e-6);
    assert.ok(Math.abs(y(222,side*4)-y(222,0))<1e-6);
    assert.equal(y(90,side*41),base(...position(90,side*41)));
  }
  for (const t of [109,160]) assert.ok(Math.abs(y(t,5)-y(t,4))<1e-6);
});

test('Panet fixtures stream once, with open approaches and a clear drive in both directions',()=>{
  const solids=createSolids(), group=new Group(),material=new MeshBasicMaterial();
  const patches=JSON.parse(readFileSync('src/city/pilot-furniture-tiles.json'));
  const props=[], landings=new Map(), extra=new Map();
  for(const info of map.tiles.filter(t=>['5_7.tile','5_8.tile'].includes(t.file))){
    const tile=open(info);
    applyFurniture(tile,info,patches);
    populateCourt(tile,info);
    reservePanet(tile,info);
    const plans=panetPlans(info,tile);
    for (const {site,landing,paths} of plans) {
      if(paths?.[1])extra.set(site.id,paths[1].landing);
      if (site.front!=='visitation') landings.set(site.id,landing);
    }
    addPanetBlock(group,info,plans,ground,solids,material);
    const geo=addPanet(group,info,tile,ground,material);
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    solids.addTile(panetCollision(tile,info,plans),info.x,info.z);
    for(const p of tile.props) props.push([info.x+p.x,info.z+p.z,p.type]);
    geo.dispose();
  }
  material.dispose();
  assert.equal(group.children.filter(m=>m.name==='panet-street').length,2);
  for(const [id,kind,t,d] of fixtures) {
    if(['tree','street_lamp','fire_hydrant'].includes(kind)) continue;
    assert.ok(solids.indoors(...position(t,kind==='stop'?-4.56:d)),String(id));
  }
  assert.equal(new Set(joins.map(j=>j[0])).size,27);
  assert.equal(landings.size,joins.length);
  assert.equal(extra.size,secondaryJoins.length);
  for(const [id,x,z] of [...joins,...secondaryJoins]){
    const [u,v]=[landings.get(id),extra.get(id)].find(p=>p && Math.hypot(p[0]-x,p[1]-z)<.01) || [];
    assert.ok(Math.hypot(u-x,v-z)<.01,id);
    const a=along(x,z), b=across(x,z);
    for(let i=.15;i<1;i+=.15){
      const p=Math.abs(b)>10 ? position(a-i*(a-6.6),b+(b>0?2.9*i:0)) : position(a,b-i*(b-Math.sign(b)*Math.min(4.97,Math.abs(b)-.55)));
      assert.ok(!solids.indoors(...p),id);
      assert.ok(props.every(([u,v])=>Math.hypot(u-p[0],v-p[1])>.55),id);
    }
  }
  for(const portal of panetPortals){
    const {t,front,rear,width}=portal;
    for(const offset of [-1.25,0,1.25]) assert.ok(solids.indoors(...position(t+offset,gateDepth(portal))));
    for(let d=rear-.8;d<front+.9;d+=.2)for(const offset of [-1.25,0,1.25])
      if(Math.abs(d-gateDepth(portal))>.07) assert.ok(!solids.indoors(...position(t+offset,d)),[t,d,offset].join());
    for(const sign of [-1,1])assert.ok(solids.indoors(...position(t+sign*(width/2+.2),-14)));
  }
  const input={throttle:1,brake:0,steer:0,drift:false},params=defaults();
  // Drive the private pavement behind the gate both ways. Separate impact
  // probes in panet-court.test.js check the closed leaves from both sides.
  for(const portal of panetPortals)for(const sign of [-1,1]){
    const {t,rear}=portal, limit=gateDepth(portal)-3.5;
    const start=sign<0?limit:rear-1, end=sign<0?rear:limit;
    const [x,z]=position(t,start), heading=Math.atan2(sign*s,-sign*c);
    const car={...createCar(),x,z,heading,travel:heading};
    seatCar(car,ground);
    for(let i=0;i<8/STEP && sign*(across(car.x,car.z)-end)<.5;i++){
      const prev={...car};
      driveCar(car,input,params,ground,STEP);
      solids.move(car,prev,STEP);
      contact(car,prev,ground,STEP);
      assert.ok(!solids.takeHit(),'passage at '+t);
    }
    assert.ok(sign*(across(car.x,car.z)-end)>0);
  }
  for(const t of [76.7,90.61])assert.ok(y(t,-9)<y(t,-7)-.6);
  for(const sign of [1,-1]){
    const start=sign>0?1:226;
    const [x,z]=position(start,0), heading=Math.atan2(-sign*c,-sign*s);
    const car={...createCar(),x,z,heading,travel:heading};
    seatCar(car,ground);
    for(let i=0;i<15/STEP && sign*(along(car.x,car.z)-start)<224;i++){
      const prev={...car};
      driveCar(car,input,params,ground,STEP);
      solids.move(car,prev,STEP);
      contact(car,prev,ground,STEP);
      assert.ok(!solids.takeHit());
      assert.equal(car.airborne,0);
    }
    assert.ok(sign*(along(car.x,car.z)-start)>=224);
  }
});
