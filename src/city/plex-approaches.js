// Private stairs are narrower than a car. Give their footprints collision
// walls instead of lifting the street surface like the driveable plaza steps.
import { Mesh } from 'three';
import { Shape, C } from './shape.js';
import { UNIT } from './format.js';
import { toWorld } from './plain.js';
import berri from '../../buildings/triplex-berri/building.json' with { type: 'json' };
import drolet from '../../buildings/quadruplex-drolet/building.json' with { type: 'json' };

const iron = 0x32293e;
const terrace = 0x695064;
const sites = new Map([
  ['-1_8.tile', [berri, drawBerri]],
  ['-1_7.tile', [drolet, drawDrolet]],
]);

function rail(s, a, b, count, height = 0.94, colour = iron) {
  const top = ([x,y,z]) => [x,y+height,z];
  s.bar(top(a),top(b),0.036,colour);
  for (let i=0; i<=count; i++) {
    const p = a.map((v,k) => v+(b[k]-v)*i/count);
    s.bar(p,top(p),i === 0 || i === count ? 0.033 : 0.019,colour);
  }
}

function drawBerri(s, base, block) {
  const front = berri.outlines[0][0][0];
  const deck = 3.65, upper = 7.12;
  // The left door opens onto the end of the flight. Leave the opening clear.
  s.box(front,10.66,deck-0.22,deck,-0.52,3.75,terrace);
  for (const [x,y,z0,z1] of [[10.66,deck-0.22,-0.52,3.75],[10.52,upper-0.23,1.08,3.78]]) {
    s.face([[front,y,z0],[x,y,z0],[x,y,z1],[front,y,z1]],[0,-1,0],C.wood);
  }
  rail(s,[10.66,deck,-0.52],[10.66,deck,2.44],10);
  rail(s,[front,deck,-0.52],[10.66,deck,-0.52],4);
  rail(s,[front,deck,3.75],[10.66,deck,3.75],4);
  s.box(front,10.52,upper-0.23,upper,1.08,3.78,C.dark);
  rail(s,[10.52,upper,1.08],[10.52,upper,3.78],10);
  for (const z of [1.08,3.78]) {
    rail(s,[front,upper,z],[10.52,upper,z],4);
    s.bar([front,upper-0.96,z],[10.47,upper-0.23,z],0.066,iron);
  }

  const foot = 14.96, steps = 18;
  const low = base(foot,3.08);
  const rise = (deck-low)/steps, run = (foot-10.66)/steps;
  for (let i=0; i<steps; i++) {
    const h = low+(i+1)*rise;
    s.box(foot-(i+1)*run,foot-i*run,h-0.092,h,2.51,3.69,C.steel);
  }
  for (const z of [2.5,3.7]) {
    const a = [foot,low,z], b = [10.66,deck,z];
    s.bar(a,b,0.081,iron);
    rail(s,a,b,steps);
  }
  block(10.66,foot,2.46,3.74);
  for (let i=0; i<3; i++) s.box(front,10.37-i*0.26,0.04,0.23+i*0.16,-0.05,1.35,C.rubble);
  block(front,10.37,-0.05,1.35);
  for (const [a,b] of [[-2.84,0],[1.31,2.33]]) {
    rail(s,[15.28,base(15.28,a),a],[15.28,base(15.28,b),b],Math.ceil((b-a)/0.23),0.78);
    s.bar([15.28,base(15.28,a)+0.18,a],[15.28,base(15.28,b)+0.18,b],0.028,iron);
    block(15.24,15.32,a,b);
  }

  // L-shaped galleries and raised yard deck in photos 52–55. Allow for
  // the slight skew of the return wall and the slope down toward the lane.
  for (const y of [0.35,deck,upper]) {
    const bottom = y === 0.35 ? -0.17 : y-0.17;
    s.prism([[-9.45,0.15],[-3,0.54],[-3,3.73],[-4.15,3.73],[-4.15,1.42],[-9.45,1.42]],bottom,y,terrace);
    if (y === upper) rail(s,[-9.45,y,1.42],[-8.43,y,1.42],3);
    rail(s,[-8.43,y,1.42],[-5.88,y,1.42],7);
    if (y > 1) {
      rail(s,[-5.88,y,1.42],[-4.15,y,1.42],5);
      rail(s,[-4.15,y,1.42],[-4.15,y,3.73],7);
    }
  }
  block.ring([[-9.45,0.15],[-9.45,1.42],[-4.15,1.42],[-4.15,3.73],[-3.06,3.73],[-3,0.54]]);
  s.box(-5.88,-4.25,-0.12,0.15,1.42,1.74,C.wood);
  block(-5.88,-4.25,1.42,1.74);
  s.bar([-4.15,-0.06,1.42],[-4.15,upper,1.42],0.05,iron);
  s.bar([-9.45,base(-9.45,1.42),1.42],[-9.45,0.35,1.42],0.078,iron);
  spiral(s,block,-9.45,1.42,0.99,[0.35,deck,upper],iron);
}

function spiral(s,block,cx,cz,radius,[low,deck,upper],colour) {
  // Each three-quarter turn connects to the same corner of the gallery.
  const point = (a,r) => [cx+r*Math.cos(a),cz+r*Math.sin(a)];
  const pole = (a,y) => { const [x,z] = point(a,radius); return [x,y,z]; };
  s.bar([cx,low,cz],[cx,upper+0.98,cz],0.078,colour);
  for (const [from,to] of [[low,deck],[deck,upper]]) {
    const count = 18;
    for (let i=0; i<count; i++) {
      const a = i*1.5*Math.PI/count, b = (i+1)*1.5*Math.PI/count;
      const y = from+(to-from)*(i+1)/count;
      s.prism([point(a,0.065),point(a,radius),point(b,radius),point(b,0.065)],y-0.09,y,colour);
      const start = pole(a,y);
      s.bar(start,pole(a,y+0.94-(to-from)/count),0.025,colour);
      s.bar(pole(a,y+0.94-(to-from)/count),pole(b,y+0.94),0.038,colour);
    }
    s.bar(pole(1.5*Math.PI,to),pole(1.5*Math.PI,to+0.94),0.03,colour);
  }
  // Octagonal collision follows the outer stringer without blocking the open corners.
  block.ring(Array.from({length:8},(_,i) => point(-i*Math.PI/4,radius)));
}

// The front flight runs across the narrow setback. At the back, a straight
// flight from the parking court hands off to the white spiral on floor one.
function drawDrolet(s, base, block) {
  const levels = [2.13,5.42,8.98];
  const paint = C.trim;
  for (const y of levels) {
    s.box(5.9,7.18,y-0.16,y,-2.45,0.26,iron);
    rail(s,[7.18,y,-2.45],[7.18,y,0.26],7);
    rail(s,[5.9,y,-2.45],[7.18,y,-2.45],3);
    if (y !== levels[0]) rail(s,[5.9,y,0.26],[7.18,y,0.26],3);

    s.box(-7.21,-5.87,y-0.16,y,-2.94,2.65,iron);
    s.box(-8.16,-7.21,y-0.16,y,-0.6,0.35,paint);
    rail(s,[-7.21,y,-2.94],[-7.21,y,y === levels[0] ? -1.77 : -0.6],5);
    rail(s,[-7.21,y,0.35],[-7.21,y,2.65],6);
    for (const z of [-2.94,2.65]) rail(s,[-7.21,y,z],[-5.9,y,z],3);
  }
  for (const z of [-2.4,0.22]) {
    s.bar([7.12,base(7.12,z),z],[7.12,2.13,z],0.064,iron);
    block(7.05,7.19,z-0.07,z+0.07);
  }
  for (const z of [-2.9,2.61]) {
    s.bar([-7.14,base(-7.14,z),z],[-7.14,8.98,z],0.064,iron);
    block(-7.21,-7.07,z-0.07,z+0.07);
  }

  const count = 11;
  const frontLow = base(6.56,2.68), rearLow = base(-9.63,-1.18);
  for (let i=0; i<count; i++) {
    const z = 2.68-i*0.22, x = -9.63+i*0.22;
    const a = frontLow+(2.13-frontLow)*(i+1)/count;
    const b = rearLow+(2.13-rearLow)*(i+1)/count;
    s.box(6.05,7.12,a-0.09,a,z-0.22,z,iron);
    s.box(x,x+0.22,b-0.09,b,-1.76,-0.66,paint);
  }
  for (const x of [6.05,7.12]) {
    const a = [x,frontLow,2.68], b = [x,2.13,0.26];
    s.bar(a,b,0.07,iron);
    rail(s,a,b,8);
  }
  for (const z of [-1.76,-0.66]) {
    const a = [-9.63,rearLow,z], b = [-7.21,2.13,z];
    s.bar(a,b,0.07,paint);
    rail(s,a,b,8,0.94,paint);
  }
  block(6.02,7.16,0.26,2.68);
  block(-9.66,-7.18,-1.78,-0.63);
  spiral(s,block,-8.16,0.35,0.95,levels,paint);
}

export function addPlexApproach(group, tile, ground, solids, material) {
  const site = sites.get(tile.file);
  if (!site) return;
  const [info, draw] = site;
  const floor = ground(info.x,info.z);
  const base = (x,z) => ground(...toWorld(info,[x,z]))-floor;
  const corners = [], ringSizes = [];
  function block(x0,x1,z0,z1) {
    block.ring([[x0,z0],[x0,z1],[x1,z1],[x1,z0]]);
  }
  block.ring = points => {
    ringSizes.push(points.length);
    for (const p of points) {
      const [x,z] = toWorld(info,p);
      corners.push((x-tile.x)*UNIT,(z-tile.z)*UNIT);
    }
  };
  const shape = new Shape();
  draw(shape,base,block);
  const mesh = new Mesh(shape.build(),material);
  mesh.position.set(info.x-tile.x,floor,info.z-tile.z);
  mesh.rotation.y = info.turn;
  mesh.name = info.name + ' · stairs';
  group.add(mesh);
  const body = solids.addTile({ corners, ringSizes, props:[], streets:[] },tile.x,tile.z);
  function dispose() {
    solids.removeTile(body);
    mesh.geometry.dispose();
    group.removeEventListener('removed',dispose);
  }
  group.addEventListener('removed',dispose);
}
