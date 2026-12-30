// Street and rear-lane survey, including estimated offsets: docs/viau-grounds.md.
// Local geometry is drawn in (u, height, -v) to keep the winding right-handed.
import { C } from './shape.js';
import { PROP, UNIT } from './format.js';
import { position, garage } from './viau-grade.js';
import { paving } from './viau-layout.js';

const iron = 0x383346, cedar = 0x385451, brick = 0x955849;
const owns = (info,u,v) => {
  const [x,z] = position(u,v);
  return x >= info.x-125 && x < info.x+125 && z > info.z-125 && z <= info.z+125;
};

// Examples of occupancy rather than a parking capacity. Feed the normal
// parking filter before instancing so the density setting and physics agree.
export function courtParking(tile,info) {
  if (!paving[info.file]) return;
  const row = (list, v, angle) => {
    for (const u of list) {
      if (!owns(info,u,v)) continue;
      const [x,z] = position(u,v);
      if (tile.props.some(p=>Math.hypot(p.x+info.x-x,p.z+info.z-z)<2.5)) continue;
      tile.props.push({type:PROP.CAR,variant:Math.floor(u*7)%8,scale:1,
        x:x-info.x,z:z-info.z,turn:angle-Math.asin(.421)});
    }
  };
  row([28,40,43,57,65],29,Math.PI/2);
  row([33,49,52,61,64],57,Math.PI/2);
  row([128,136,140,156,168,179,189,196,205,218,224,233,241,250,253],48.3,Math.PI/2);
  row([198,202,212,250],36.8,-Math.PI/2);
  for (const v of [39,46,49,53,61,64]) row([272],v,0);
}

export function drawYards(s,info,ground,corners,sizes) {
  const first = s.p.length;
  const h = (u,v)=>ground(...position(u,v));
  const pt = (u,v,y)=>[u,h(u,v)+y,-v];
  function body(a,b,v,w) {
    sizes.push(4);
    for (const [u,d] of [[a,v],[b,v],[b,w],[a,w]]) {
      const [x,z] = position(u,d);
      corners.push((x-info.x)*UNIT,(z-info.z)*UNIT);
    }
  }
  function slab(a,b,v,w,bottom,top,colour,cap,solid=false) {
    if (!owns(info,(a+b)/2,(v+w)/2)) return;
    const base = h((a+b)/2,(v+w)/2);
    s.box(a,b,base+bottom,base+top,-w,-v,colour,cap);
    if (solid) body(a,b,v,w);
  }
  // Open steelwork uses two-sided strips rather than a solid bar per wire.
  function strip(a,b,v,y,z,w) {
    const e=[[a-w,v,y],[a+w,v,y],[b+w,v,z],[b-w,v,z]].map(q=>pt(...q));
    for(const side of [-1,1]) s.face(e,[0,0,side],iron);
  }
  function rail(a,b,v,high=.86) {
    if (!owns(info,(a+b)/2,v)) return;
    for (const y of [.13,high]) s.bar(pt(a,v,y),pt(b,v,y),.026,iron);
    const n=Math.ceil((b-a)/.22);
    for (let i=0;i<=n;i++) {
      const u=a+(b-a)*i/n;
      strip(u,u,v,i%6 ? .13 : -.03,high+.055,i%6 ? .014 : .032);
    }
    body(a,b,v-.04,v+.04);
  }
  function hedge(a,b,v,high=.58) {
    for (let u=a;u<b-.1;u+=1.5) {
      const end=Math.min(b,u+1.46);
      if (!owns(info,(u+end)/2,v)) continue;
      const base=h(u,v);
      s.box(u,end,base-.045,base+high+.07*Math.cos(u*5),-v-.36,-v+.36,cedar,C.snow,.23);
      if (high>.7) body(u,end,v-.36,v+.36);
    }
  }
  // Flexible striped markers at the outer edges of the park cycle path.
  for (const [u,v] of [[89,8.4],[93.5,8.4],[86.8,75.2],[91.4,75.2]]) {
    if (!owns(info,u,v)) continue;
    const y=h(u,v);
    s.lathe(u,-v,[[.085,y],[.055,y+.55],[.055,y+.66],[.055,y+.74],[.055,y+.84],[0,y+.88]],
      6,[iron,C.gold,iron,C.gold,iron]);
    body(u-.07,u+.07,v-.07,v+.07);
  }
  // The two courts have different driveways and a planted divider.
  hedge(23.6,72,42.4,1.08);
  for (const [u,v] of [[35,41],[50,43.7],[64,41],[129,50],[169,50]]) {
    if (!owns(info,u,v)) continue;
    s.lathe(u,-v,[[.12,h(u,v)],[.1,h(u,v)+2.4],[.02,h(u,v)+3.4]],5,C.wood);
    for (const d of [-1,1]) s.bar(pt(u,v,1.6),pt(u+d*.86,v+d*.4,3.2),.052,C.wood);
    body(u-.11,u+.11,v-.11,v+.11);
  }

  // Bō: planted strips and two concrete cheeks shielding the sloping drive.
  hedge(109,124,12.5);
  hedge(150,170.8,12.55);
  for (const side of [-1,1]) {
    const u=garage+side*2.94;
    if (!owns(info,u,11)) continue;
    for (let i=0;i<3;i++) {
      const v=8.18+i*2;
      const top=h(u+side*.2,v+1)+.22+i*.15;
      s.box(u-.155,u+.155,h(garage,v+2)-.09,top,-v-2,-v,C.trim,C.snow);
    }
    body(u-.155,u+.155,8.18,14.18);
    for (let v=10.4;v<14.2;v+=1.8) {
      const base=h(u+side*.2,v);
      s.bar([u,base+.27,-v],[u,base+.98,-v],.026,C.steel);
    }
    const y=h(u+side*.2,12)+.98;
    s.bar([u,y,-10.4],[u,y,-14.05],.03,C.steel);
  }
  for (let i=0;i<4;i++) {
    const u=180.2+(i%2)*.86, v=9.4+Math.floor(i/2)*1.15;
    slab(u,u+.7,v,v+.82,0,1,0x3b655b,cedar,true);
    slab(u-.05,u+.75,v-.05,v+.87,1,1.08,cedar,C.snow);
  }
  // Bowed ornamental grasses on both sides of the Bō walk.
  function grass(u,v,length) {
    for (let i=0;i<length*6;i++) {
      const a=u+i/6, b=v+.18*Math.sin(i*4.8);
      if (!owns(info,a,b)) continue;
      const high=.39+.26*Math.cos(i*6.71);
      for(const d of [-1,1]) {
        const blade=[pt(a-.095,b,0),pt(a+.095,b,0),pt(a+d*.23,b+.14,high)];
        for (const z of [-1,1]) s.face(blade,[0,0,z],i%2?0x9d815e:0xb6986e);
      }
    }
  }
  grass(132,11.5,11.5);
  grass(148,11.6,5);
  grass(106.6,12.1,3.2);
  grass(270.4,74.25,5.2);
  // Short, gated black mesh return between the garage and first duplex.
  for (let v=13;v<24;v+=2) {
    if (!owns(info,189,v)) continue;
    s.bar(pt(189,v,0),pt(189,v,1.56),.033,iron);
    for(const y of [.14,1.54]) s.bar(pt(189,v,y),pt(189,v+2,y),.024,iron);
    body(188.96,189.04,v,v+2);
  }
  // Iron front fences stop at the lower door paths and upper flights.
  for (const [a,b] of [[215.15,215.95],[217.7,220.6],[236.2,238.9],
    [243.7,246.45],[251.4,254.1]]) rail(a,b,8.75);
  hedge(197.7,199.4,9.9);
  hedge(265.3,268.7,9.2);
  hedge(274,281.9,9.4);
  for (const u of [183.4,189.5,196.7,207,218,233,247,261.5]) hedge(u,u+1.6,74.65,.82);
  for (const v of [36,48.5,60.8,73.1]) {
    slab(292.98,293.62,v-.37,v+.37,-.05,.92,cedar,C.snow,true);
  }

  // Viau blind parking court. Screen beside the driveway, shelter toward Ontario.
  slab(270.4,275.3,73.9,74.27,-.08,2.15,brick,C.trim,true);
  hedge(270.6,275.6,74.85);
  hedge(264.9,275,31.2,1.2);
  const glass=0x76859d;
  slab(280,284.5,79.75,81.15,2.38,2.57,C.steel,C.snow);
  slab(280,284.5,79.83,79.91,.19,2.38,glass,C.trim,true);
  for (const u of [280,282.2,284.4]) slab(u,u+.09,79.75,79.96,-.04,2.4,C.pale,C.tin);
  slab(280,280.1,79.91,81.15,.02,2.4,glass,C.tin,true);
  slab(280.4,283.85,79.95,80.42,.34,.49,C.dark,C.trim,true);
  for (const u of [280.55,283.55]) slab(u,u+.09,80.12,80.22,-.02,.35,C.dark,C.tin);

  // The blind Viau lot ends beside the lane, separated by planting.
  for (let i=0;i<16;i++) {
    const v=32+i*1.5;
    slab(264.15,264.78,v,v+1.48,-.06,1.05+.15*Math.sin(i),cedar,C.snow,true);
  }
  // Back gates at the duplexes, low pale panels, a padlocked steel fence
  // behind Bō. Leave the three garage doors and the travel strip clear.
  for (const [start,end] of [[107,184.5],[190.6,221.4],[235.6,240],[244,258.6]]) {
    const mesh=start===107;
    for(let a=start;a<end-.1;a+=2.5) {
      const b=Math.min(a+2.5,end), v=mesh?36.3:33.2;
      if (!owns(info,(a+b)/2,v)) continue;
      const gate=mesh ? a===144.5 : (a-start)%7.5===0;
      const high=mesh?1.72:1.83;
      const colour=mesh?iron:gate?C.stone:C.trim;
      for (const y of [.14,high]) s.bar(pt(a,v,y),pt(b,v,y),.034,colour);
      s.bar(pt(a,v,-.04),pt(a,v,high+.09),.052,colour);
      if(mesh) {
        for (let i=0;i<3;i++) {
          const u=a+(b-a)*i/3, w=u+(b-a)/3;
          strip(u,w,v,.14,high,.014);
          strip(w,u,v,.14,high,.014);
        }
      } else {
        slab(a+.04,b-.04,v-.04,v+.04,-.04,high-.02,colour,C.snow);
      }
      if(gate) s.bar(pt(a,v,.16),pt(b,v,high),.041,mesh?iron:C.pale);
      body(a,b,v-.06,v+.06);
    }
  }
  // Paired gravel wheel tracks, ornamental boxes and overhead services.
  function mark(a,v,b,w,width,colour) {
    if (!owns(info,(a+b)/2,(v+w)/2)) return;
    const n=width/(2*Math.hypot(b-a,w-v)),x=(w-v)*n,z=(a-b)*n;
    s.face([[a+x,v+z],[a-x,v-z],[b-x,w-z],[b+x,w+z]].map(([x,y])=>pt(x,y,.024)),[0,1,0],colour);
  }
  for (let u=110;u<194;u+=3) for (const d of [-.82,.82]) {
    const v=43.9-.011*u+d;
    mark(u,v,u+3,v-.033,.38,0x67627b);
  }
  for (let i=0;i<72;i++) {
    const wave=t=>261.7-.011*t+.36*Math.sin(.74*t);
    mark(wave(i/2+8),i/2+8,wave(i/2+8.5),i/2+8.5,.096,C.copper);
  }
  for (const v of [10,11.4,13,16.5,17,21,23.5]) {
    const u=261.66+.39*Math.sin(.74*v)+.38;
    if (!owns(info,u,v)) continue;
    const r=.095+.052*Math.sin(v*3);
    s.face(Array.from({length:7},(_,i)=>pt(u+r*Math.sin(i*.898),v+r*Math.cos(i*.898),.026)),[0,1,0],C.copper);
  }
  for (const u of [132,146,159,175,201,214,229,244]) {
    slab(u,u+1.45,45.6,46.22,-.04,.56,C.wood,C.snow,true);
    for(let i=0;i<5;i++) {
      const v=45.59, a=u+i*.29;
      if (!owns(info,a,v)) continue;
      const h1=.27+.08*Math.sin(i*1.8),h2=.27+.08*Math.sin((i+1)*1.8);
      s.face([pt(a,v,h1),pt(a+.29,v,h2),pt(a+.29,v,h2+.09),pt(a,v,h1+.09)],[0,0,1],C.copper);
    }
    hedge(u+.1,u+1.4,47.2,.62);
  }
  for(let i=0;i<5;i++) {
    const u=116+34*i,v=39.6-.011*u;
    if(!owns(info,u,v)) continue;
    s.bar(pt(u,v,-.04),pt(u,v,7.5),.13,C.wood);
    body(u-.13,u+.13,v-.13,v+.13);
    s.bar(pt(u,v-.7,7),pt(u,v+.7,7),.062,C.wood);
    if(i<4) for(const d of [-.52,.52]) {
      const wire=t=>pt(u+t*34,v+d-t*.374,7.1-2.2*t*(1-t));
      for(let k=0;k<4;k++) s.bar(wire(k/4),wire((k+1)/4),.018,iron);
    }
  }
  for (let i=first;i<s.p.length;i+=3) {
    const [x,z]=position(s.p[i],-s.p[i+2]);
    s.p[i]=x-info.x; s.p[i+2]=z-info.z;
  }
}

// Private pedestrian ramps run beside, never through, the stair flights.
// Derive their upper edges from the same landing datum as viau-shells.js.
export function drawRamps(s, info, ground, plans, corners, sizes) {
  for (const {site,front,door,landing} of plans) {
    const bo=site.style==='bo';
    if (!bo && !site.ramp) continue;
    const half=bo ? 1.3 : 1.025;
    const top=ground(...landing)+site.steps*.155;
    const inner=bo ? .78 : .16, outer=inner+1.34;
    const run=bo ? 11.6 : 6.8;
    const at=(t,d)=>front.point(door-half-t,d);
    const toe=ground(...at(run+1.4,outer))+.015;
    const point=(t,d,y=0)=>{
      const [x,z]=at(t,d);
      const k=Math.max(0,Math.min(1,(t-1.4)/run));
      return [x-info.x,top+(toe-top)*k+y,z-info.z];
    };
    const end=run+1.4;
    const back=bo ? 2.2 : .78;
    const across=[front.nx,0,front.nz];
    const side=[-front.nz,0,front.nx];
    const mid=bo ? 7 : 4.8;
    for(const [a,b] of [[0,1.4],[1.4,mid],[mid,end]]) {
      s.face([point(a,inner),point(b,inner),point(b,outer),point(a,outer)],[0,1,0],C.pale);
      for (const d of [inner,outer]) {
        const normal=d===outer ? across : across.map(n=>-n);
        const low=t=>Math.min(-.08,ground(...at(t,d))-point(t,d)[1]-.07);
        s.face([point(a,d),point(b,d),point(b,d,low(b)),point(a,d,low(a))],normal,C.stone);
        for (const y of [.46,.91]) s.bar(point(a,d,y),point(b,d,y),.031,C.trim);
        for (let t=a;t<b-.01;t+=1.45) s.bar(point(t,d),point(t,d,.91),.03,C.trim);
      }
    }
    for(const d of [inner,outer]) s.bar(point(end,d),point(end,d,.91),.03,C.trim);
    if (outer>back+.3) {
      s.face([point(0,back),point(0,outer),point(0,outer,-.52),point(0,back,-.52)],side.map(n=>-n),C.stone);
      s.bar(point(0,back,.87),point(0,outer,.91),.031,C.trim);
    }
    // A car cannot fit between the two rails. Keep the public walk clear.
    sizes.push(4);
    for (const [t,d] of [[0,inner],[end,inner],[end,outer],[0,outer]]) {
      const [x,,z]=point(t,d);
      corners.push(x*UNIT,z*UNIT);
    }
  }
}
