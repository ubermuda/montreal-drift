import * as THREE from 'three';
import { Shape, C } from './shape.js';
import { propMaterial } from './models.js';

// Limits of each run in unscaled map metres, bottom to top. Mapped centrelines
// © OpenStreetMap contributors (ODbL). Widths, landings and rises are estimates.
// The coarse terrain grid doesn't resolve terraces. Each landing blends back
// into the surrounding snow over the distance specified by "apron".
export const stairs = [
  { site:'ring', way:108457171, bottom:[91.08,-21.60], top:[111.49,-7.97], width:19, flights:[7,7,7,7], gap:1.8, landing:5, apron:12 },
  { site:'arts', way:116711268, bottom:[383.68,-773.44], top:[363.87,-786.38], width:22, flights:[8,8,8], gap:2, landing:4, apron:10 },
  { site:'arts', way:116711272, bottom:[428.84,-733.46], top:[419.73,-740.8], width:14, flights:[8,8], gap:1.6, landing:3, apron:7 },
  { site:'arts', way:189448475, bottom:[427.5,-866.29], top:[418.53,-852.85], width:9, flights:[9,9], gap:1.8, landing:1, apron:2 },
  { site:'arts', way:1242851227, bottom:[412.77,-844.21], top:[407.01,-835.58], width:8, flights:[10,10], gap:1.2, landing:2, apron:7 },
];

export function stairRun({ bottom:[x,z], top, width, flights, gap, landing, apron, rise=0.155 }) {
  const length = Math.hypot(top[0]-x,top[1]-z);
  const u = (top[0]-x)/length, v = (top[1]-z)/length;
  const count = flights.reduce((sum,n) => sum+n,0);
  const tread = (length-gap*(flights.length-1))/count;
  const half = width/2, shoulder = Math.min(3,half/2);
  const end = length+landing+apron;
  const spans = [];
  let d = 0, h = 0;
  for (const n of flights) {
    spans.push({ start:d, stop:d+n*tread, base:h });
    d += n*tread+gap;
    h += n*rise;
  }

  // Tyres ride the line through the tread edges instead of jumping at each riser.
  function lift(px,pz) {
    const along = (px-x)*u+(pz-z)*v;
    if (along <= 0 || along >= end) return 0;
    const across = Math.abs((pz-z)*u-(px-x)*v);
    if (across >= half+shoulder) return 0;
    let height = 0;
    for (const {start, stop} of spans)
      height += Math.max(0, Math.min(along,stop)-start)*rise/tread;
    return height*Math.min(1,(end-along)/apron)*Math.min(1,(half+shoulder-across)/shoulder);
  }

  function draw(s, ground) {
    const point = (a,b,y) => {
      const px=x+u*a-v*b, pz=z+v*a+u*b;
      return [px,ground(px,pz)+y+0.035,pz];
    };
    function strip(a,b,low,high,colour) {
      for (const side of [-1,1]) {
        const inner=side*half, outer=side*(half+shoulder);
        s.face([point(a,inner,low),point(b,inner,high),point(b,outer,0),point(a,outer,0)],[0,1,0],C.trim);
      }
      s.face([point(a,-half,low),point(a,half,low),point(b,half,high),point(b,-half,high)],[0,1,0],colour);
    }
    let at=0, level=0;
    for (const [i,n] of flights.entries()) {
      if (i) { strip(at,at+gap,level,level,C.pale); at+=gap; }
      for (let j=0;j<n;j++) {
        const edge = b => point(at,b,level);
        const next = b => point(at,b,level+rise);
        s.face([edge(-half),edge(half),next(half),next(-half)],[-u,0,-v],j===0 ? C.gold : C.slate);
        for (const side of [-1,1])
          s.face([edge(side*half),next(side*half),point(at,side*(half+shoulder),0)],[-u,0,-v],C.stone);
        level+=rise;
        strip(at,at+tread,level,level,j%2 ? C.white : C.snow);
        at+=tread;
      }
    }
    strip(length,length+landing,h,h,C.pale);
    strip(length+landing,end,h,0,C.trim);
    for (const side of [-1,1]) {
      const b=side*(half-0.18);
      for (const [i,{start,stop,base}] of spans.entries()) {
        const top=base+flights[i]*rise;
        const rail=(a,y)=>point(a,b,y+1);
        const posts=Math.ceil((stop-start)/2.2);
        for (let k=0;k<=posts;k++) {
          const a=start+k*(stop-start)/posts, y=base+k*(top-base)/posts;
          s.bar(point(a,b,y),rail(a,y),0.055,C.steel);
        }
        s.bar(rail(start,base),rail(stop,top),0.075,C.steel);
        if (i) s.bar(rail(start-gap,base),rail(start,base),0.075,C.steel);
      }
    }
  }
  return { lift, draw };
}

export function createStairs(root, ground) {
  const runs = stairs.map(stairRun);
  const material = propMaterial();
  for (const [i,run] of runs.entries()) {
    const s = new Shape();
    run.draw(s,ground);
    const mesh = new THREE.Mesh(s.build(),material);
    mesh.name = 'stairs-' + stairs[i].way;
    root.add(mesh);
  }
  return (x,z) => {
    let above=0;
    for (const run of runs) above=Math.max(above,run.lift(x,z));
    return ground(x,z)+above;
  };
}

// Studio views share the same stair profiles as the street. The catalogue uses
// the main Place des Arts flight as the viewpoint for the whole esplanade.
export const esplanade = stairs.find(s => s.site === 'arts');
export function stairView(run) {
  const [x,z] = run.bottom, [a,b] = run.top;
  const half = Math.hypot(a-x,b-z)/2;
  return { x:(x+a)/2, z:(z+b)/2, turn:Math.atan2(b-z,x-a),
    outlines:[[[half,-run.width/2],[-half,run.width/2]]],
    height:run.flights.reduce((n,f) => n+f,0)*(run.rise ?? 0.155) };
}

export function studioSteps(run, info) {
  const local = ([x,z]) => [
    (x-info.x)*Math.cos(info.turn)-(z-info.z)*Math.sin(info.turn),
    (x-info.x)*Math.sin(info.turn)+(z-info.z)*Math.cos(info.turn),
  ];
  const shape = new Shape();
  stairRun({...run,bottom:local(run.bottom),top:local(run.top)}).draw(shape,()=>0);
  return shape.build();
}
