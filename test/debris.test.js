import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4 } from 'three';
import { STEP, createCar } from '../src/physics.js';
import { createLoop } from '../src/loop.js';
import { createChunks, createSpray } from '../src/city/car.js';
import { advanceDebris, debrisSurface, restingAngle } from '../src/city/debris.js';
import { createSolids, GIVES } from '../src/city/solid.js';
import { PROP } from '../src/city/format.js';

const near = (a,b,tol=1e-6) => assert.ok(Math.abs(a-b)<tol, a+' vs '+b);
const body = surface => ({ x:0,y:surface(0,0),z:0,vx:0,vy:0,vz:0,surface });
const tick = o => advanceDebris(o,STEP,0,.3,.7);

test('a deck edge starts a finite world-space fall, with no overhead capture on the street',()=>{
  const bridge = { height:id=>id ? ()=>12 : ()=>2, terrain:()=>2, onDeck:x=>x<1 };
  const o = body(debrisSurface(bridge,2,1));
  o.vx = 3; o.vy = 4;
  for (let i=0;i<120;i++) tick(o);
  near(o.x,3); near(o.y,12+4-9.81/2);
  assert.equal(debrisSurface(bridge,2,0)(0,0),2);
  let bounced = false;
  for (let i=0;i<600;i++) {
    tick(o); assert.ok(o.y>=2);
    if (o.vy>0) bounced=true;
  }
  assert.ok(bounced);
  assert.deepEqual([o.y,o.vy,o.vx],[2,0,0]);
});

test('slopes redirect the rebound downhill and dissipate sliding speed to rest',()=>{
  const o = body(x=>10+.2*x);
  o.vy = -6;
  tick(o);
  assert.ok(o.vx<0 && o.vy>0);
  for (let i=0;i<400;i++) tick(o);
  assert.equal(o.y,o.surface(o.x,o.z));
  assert.equal(Math.hypot(o.vx,o.vy,o.vz),0);
  near(restingAngle(o,1,0,6,1.53),1.53-Math.atan(.2));
  near(restingAngle(o,-1,0,6,1.53),1.53+Math.atan(.2));
});

function launch(fps) {
  const height = (x,z)=>15+.1*z;
  const bridge = {height:()=>height, terrain:height, raised:()=>false, separated:()=>false};
  const solids = createSolids(1,bridge);
  const props = [PROP.CONE,PROP.HYDRANT].map((type,i)=>({type,x:i ? .35 : -.35,z:-2,turn:0,scale:1}));
  const tile = solids.addTile({props,ringSizes:[],streets:[]},0,0);
  const car = {...createCar(),speed:60};
  solids.move(car,{...car},STEP);
  const cone = solids.cones[0], post = tile.posts.get(props[1]);
  assert.ok(post.broken && cone.vy>0);
  const still = {...createCar(),x:200,z:200};
  const loop = createLoop(STEP);
  const log = [];
  for (let i=0;i<fps*8;i++) loop.advance(1/fps,()=>{
    solids.move(still,still,STEP);
    log.push([cone.x,cone.y,cone.z,post.fx,post.altitude,post.fz]);
  });
  assert.ok(!solids.moving(cone) && !solids.moving(post));
  near(post.altitude,height(post.fx,post.fz));
  near(post.tilt,GIVES[post.type].lies-Math.atan(.1*post.dirZ));
  near(log[59][4],height(post.x,post.z)+4-9.81/8);
  solids.reset();
  near(cone.y,height(cone.x,cone.z));
  assert.equal(post.fragment,null);
  return log;
}

test('loose cones and hydrants keep matching altitude and tilt at different display rates',()=>{
  const log=launch(60);
  for(const fps of [30,144]) assert.deepEqual(launch(fps),log);
});

test('snow chunks keep their launch surface and flight time across render rates',t=>{
  t.mock.method(Math,'random',()=>.5);
  const positions = fps=>{
    const scene = new Group();
    let deck = ()=>10;
    const chunks = createChunks(scene,()=>0,1,()=>deck);
    chunks.emit(0,0,2,0,1);
    deck = ()=>30;
    const m = new Matrix4();
    const frames = [];
    for(let i=1;i<=fps*2;i++) {
      chunks.update(1/fps);
      if (i%(fps/2)===0) {
        scene.children[0].getMatrixAt(0,m);
        frames.push([...m.elements]);
      }
    }
    near(frames[0][13],11+1.5-9.81/8);
    near(frames.at(-1)[0],0);
    return frames;
  };
  const frames = positions(60);
  for(const fps of [30,144]) assert.deepEqual(positions(fps),frames);
});

test('powder rises, settles under drag and expires on the ground',t=>{
  t.mock.method(Math,'random',()=>.5);
  const scene = new Group(), spray = createSpray(scene,()=>9,1);
  spray.emit(0,0,1,0,1);
  const {position,life} = scene.children[0].geometry.attributes;
  spray.update(.1);
  assert.ok(position.getY(0)>9.2);
  spray.update(.4);
  assert.equal(life.getX(0),0);
});
