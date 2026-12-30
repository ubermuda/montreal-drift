// A local replacement for land triangles. Roads, sidewalks and buildings keep
// their original vertices, so the facade and traffic records still match.
import { Mesh } from 'three';
import { PROP, UNIT } from './format.js';
import { Shape, C, chance } from './shape.js';

export async function loadPark() {
  try {
    const response = await fetch(new URL('./la-fontaine.json', import.meta.url));
    if (response.ok) return await response.json();
  } catch { /* The frozen tiles remain playable without this supplement. */ }
  return null;
}

function inside(outline, x, z) {
  let yes = false;
  let [u,v] = outline.at(-1);
  for (const [a,b] of outline) {
    if ((b > z) !== (v > z) && x < a+(u-a)*(z-b)/(v-b)) yes = !yes;
    u = a; v = b;
  }
  return yes;
}

// Cache only the changed grid nodes. The 10 m triangles subdivide the base
// 50 m planes along the same diagonal, including across the patch boundary.
function refine(base, entries) {
  const heights = new Map();
  const key = (x,z) => x + 100000*z;
  for (const [point, [cm, weight]] of Object.entries(entries)) {
    const [x,z] = point.split(',').map(Number);
    heights.set(key(x,z), base(x,z)*(1-weight/100) + cm*weight/10000);
  }
  const at = (x,z) => heights.get(key(x,z)) ?? base(x,z);
  return (x,z) => {
    if (x < -220 || x > 570 || z < -3250 || z > -2300) return base(x,z);
    const u = Math.floor(x/10)*10, v = Math.floor(z/10)*10;
    const a = (x-u)/10, b = (z-v)/10;
    return at(u,v)*(1-Math.max(a,b)) + at(u+10,v+10)*Math.min(a,b)
      + at(a>b ? u+10 : u, a>b ? v : v+10)*Math.abs(a-b);
  };
}

export function createPark(base, data) {
  const ground = data ? refine(base, data.heights) : base;
  if (data) ground.spacing = (x,z) => data.tiles[Math.floor(x/250)+'_'+Math.floor(-z/250)+'.tile'] ? 10 : 50;
  function apply(tile, info) {
    const part = data?.tiles[info.file];
    if (!part) return;
    const { verts, index } = tile;
    if (verts.length !== part.vertices*4 || index.length !== part.indices) return;
    const next = new Int16Array(verts.length + part.points.length*4);
    next.set(verts);
    part.points.forEach(([x,z,k], i) => next.set([x,0,z,k << 8], verts.length + 4*i));
    const faces = [];
    for (let i=0; i<index.length; i+=3) {
      const k = verts[index[i]*4+3] >> 8;
      if (k !== 2 && k !== 3 && k !== 6) faces.push(index[i], index[i+1], index[i+2]);
    }
    for (const i of part.faces) faces.push(part.vertices+i);
    tile.verts = next;
    tile.index = Uint32Array.from(faces);
    tile.props = tile.props.filter(p => p.type > PROP.LIT_TREE || !inside(data.outline, info.x+p.x, info.z+p.z));
    for (const [u,v] of part.trees) {
      const x = u/10, z = v/10;
      tile.props.push({ x,z, type:PROP.BARE_TREE, variant:0, turn:chance(x,0,z)*Math.PI*2, scale:.68+.52*chance(x,1,z) });
    }
  }

  function crossings(group, info, tile, height, props) {
    if (!data?.tiles[info.file]) return;
    const shape = new Shape(), corners = [];
    data.bridges.forEach(([[x,z],[u,v]], i) => {
      if (Math.abs(x-info.x)>=125 || Math.abs(z-info.z)>=125) return;
      const length = Math.hypot(u-x,v-z), dx = (u-x)/length, dz = (v-z)/length;
      const width = i ? 2.2 : 1.6;
      const point = (s,t,h) => {
        const a = x+dx*s-dz*t, b = z+dz*s+dx*t;
        return [a-info.x,height(a,b)+h,b-info.z];
      };
      const slabs = i ? Math.ceil(length/.32) : 4;
      for (let j=0; j<slabs; j++) {
        const a = j*length/slabs, b = (j+1)*length/slabs;
        const p = (s,t) => point(s,t,.055);
        shape.face([p(a,-width),p(b,-width),p(b,width),p(a,width)], [0,1,0], i ? (j%2 ? C.wood : C.bronze) : C.stone);
      }
      for (const side of [-width,width]) {
        const n = Math.ceil(length/1.65), ink = i ? C.pane : C.slate;
        if (i) {
          shape.bar(point(0,side,-.1),point(length,side,-.1),.15,ink);
          for (let j=1; j<n*6; j++) {
            if (j%6 === 0) continue;
            const s = j*length/(n*6);
            shape.bar(point(s,side,.18),point(s,side,1.13),.025,ink);
          }
        }
        for (let j=0; j<=n; j++) {
          const s = j*length/n;
          shape.bar(point(s,side,0),point(s,side,1.22),.085,ink);
          if (j) for (const h of (i ? [.2,1.13] : [.2,.62,1.13])) shape.bar(point(s-length/n,side,h),point(s,side,h),.055,h>1 && !i ? C.trim : ink);
        }
        // Clockwise in x,z. The solids system uses the left normal as outside.
        for (const [s,t] of [[0,-.09],[0,.09],[length,.09],[length,-.09]]) {
          const [a,,b] = point(s,side+t,0);
          corners.push(Math.round(a*UNIT), Math.round(b*UNIT));
        }
      }
    });
    for (const [a,b] of data.lamps) {
      const x = a-info.x, z = b-info.z, y = height(a,b);
      if (Math.abs(x)>=125 || Math.abs(z)>=125) continue;
      shape.lathe(x,z,[[.19,y],[.17,y+.4],[.075,y+.55],[.055,y+3.8],[.19,y+3.88]],6,C.pane);
      shape.lathe(x,z,[[.13,y+3.88],[.18,y+4.15],[.13,y+4.25]],6,C.warm,{glow:.85});
      shape.lathe(x,z,[[.2,y+4.25],[.06,y+4.38],[0,y+4.47]],6,C.pane);
      for (const [dx,dz] of [[-1,-1],[-1,1],[1,1],[1,-1]]) {
        corners.push(Math.round((x+dx*.14)*UNIT),Math.round((z+dz*.14)*UNIT));
      }
    }
    if (!corners.length) return;
    tile.ringSizes = Uint16Array.from([...tile.ringSizes, ...Array(corners.length/8).fill(4)]);
    tile.corners = Int16Array.from([...tile.corners,...corners]);
    const geo = shape.build();
    group.add(new Mesh(geo,props));
    return geo;
  }
  return { ground, apply, crossings };
}
