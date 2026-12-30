import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {terrain,gradeForce} from '../src/city/elevation.js';
import {map,open} from './help/city.js';
import {createSolids} from '../src/city/solid.js';
import {createCar,step,STEP} from '../src/physics.js';
import {defaults} from '../src/params.js';
import {entranceGeometry,hospitalEntrances,reserveHospitalAccess} from '../src/city/hospital-entrances.js';

const site=map.landmarks.find(l=>l.model==='chum');
const info=map.tiles.find(t=>t.x===1125 && t.z===-1125);
const ground=terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const c=Math.cos(site.turn), s=Math.sin(site.turn);
const at=(u,v)=>({x:site.x+c*u+s*v,z:site.z-s*u+c*v});

test('both hospital doors sit on the measured collision walls and follow the grade',()=>{
  const geo=entranceGeometry(site,ground);
  const {position:p,uv}=geo.attributes;
  assert.ok(p.count/3<1000);
  const solids=createSolids();
  const tile=open(info);
  const access=reserveHospitalAccess(site,tile,info);
  assert.equal(reserveHospitalAccess(site,tile,{x:1375,z:-1125}),undefined);
  const body=solids.addTile(tile,info.x,info.z);
  for (const {localX:x,localZ:z,facing,slope} of hospitalEntrances) {
    for (const u of [-4,0,4]) {
      for (const d of [-.35,.35]) {
        const point=at(x+u,z+u*slope+d*facing);
        assert.equal(solids.indoors(point.x,point.z),d<0);
      }
    }
  }
  const emergency=at(-26,-57);
  assert.ok(access(emergency.x-info.x,emergency.z-info.z));
  assert.ok(!tile.props.some(o=>access(o.x,o.z)));
  const y=ground(site.x,site.z);
  for(let i=0;i<p.count;i++){
    const {x,z}=at(p.getX(i),p.getZ(i));
    const h=p.getY(i)+y-ground(x,z);
    assert.ok(h>=-.036 && h<9);
    assert.ok(uv.getX(i)>=0 && uv.getX(i)<=1 && uv.getY(i)>=0 && uv.getY(i)<=1);
    if (h<2.5) assert.ok(Math.abs(p.getZ(i)+17)<.45 || Math.abs(p.getZ(i)+53.72)<.45);
  }
  solids.removeTile(body);
  geo.dispose();
});

test('both directions clear Sanguinet, Saint-Denis, the plaza connector and the drop-off',()=>{
  const params=defaults(), tile=open(info);
  reserveHospitalAccess(site,tile,info);
  for (const [u,v,a,b] of [[-45,-64,-8,-64],[35,63,82,63],[52,55,52,9],[63,-8,99,-8]]) {
    for (const reverse of [false,true]) {
      const first=at(u,v), last=at(a,b);
      const [start,end]=reverse?[last,first]:[first,last];
      const yaw=Math.atan2(start.x-end.x,start.z-end.z);
      const car=Object.assign(createCar(),start,{speed:28,heading:yaw,travel:yaw});
      const solids=createSolids();
      solids.addTile(tile,info.x,info.z);
      for(let i=0;i<900 && Math.hypot(end.x-car.x,end.z-car.z)>.2;i++){
        const prev={...car};
        step(car,{throttle:.15,brake:0,steer:0,drift:false},params);
        gradeForce(car,ground,STEP);
        solids.move(car,prev,STEP,1,false);
        assert.ok(!solids.takeHit(),[u,v,a,b,reverse].join(','));
      }
      assert.ok(Math.hypot(end.x-car.x,end.z-car.z)<.2);
    }
  }
});
