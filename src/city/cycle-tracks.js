import * as THREE from 'three';
import { UNIT } from './format.js';
import { drape } from './elevation.js';
import { cycleStrips, indexCycles, innerLimit, reserveCycleLanes } from './cycle-layout.js';
import { olmstedStrips } from './road-surfaces.js';
import { cycleMaterial, paint } from './cycle-paint.js';

// Clip to the tile before cutting along the elevation grid. Reconstruct
// texture coordinates from the originating strip after both operations.
function clip(poly,axis,sign) {
  const inside = p => 125-sign*p[axis];
  const out = [];
  let a = poly.at(-1);
  for (const b of poly) {
    const u=inside(a), v=inside(b);
    if (u*v<0) out.push(a.map((n,i) => n+(b[i]-n)*u/(u-v)));
    if (v>=0) out.push(b);
    a=b;
  }
  return out;
}

function taper(e,a,side,width,row) {
  if (!side) return 0;
  const t = e.distance+a;
  const d = Math.max(e.narrowStart*(1-t/10), e.narrowEnd*(1-(e.total-t)/10),0);
  return Math.sign(side)*Math.min(d,Math.max(0,Math.abs(side)-width/2-innerLimit(row)));
}

export function cycleGeometry(strips,info,ground) {
  if (!strips.length) return;
  const verts=[], index=[], sources=[];
  for (const strip of strips) {
    const {e,s,t,side,width} = strip;
    const point = (a,b) => {
      const bend = a===0 ? e.start : a===e.length ? e.end : 0;
      b -= taper(e,a,side,width,strip.row);
      const along = a+(side+b)*(bend ?? 0);
      return [e.x-info.x+along*e.dx-(side+b)*e.dz, e.z-info.z+along*e.dz+(side+b)*e.dx];
    };
    const w=width/2;
    let poly=[point(s,-w),point(s,w),point(t,w),point(t,-w)];
    for (const axis of [0,1]) for (const sign of [-1,1]) poly=clip(poly,axis,sign);
    if (poly.length<3) continue;
    const first=verts.length/4;
    for (const [x,z] of poly) verts.push(x*UNIT,0,z*UNIT,sources.length);
    for (let i=2; i<poly.length; i++) index.push(first,first+i-1,first+i);
    sources.push(strip);
  }
  if (!sources.length) return;
  const { data,faces } = drape(verts,index,info.x,info.z,ground);
  const pos=[], uv=[], winter=[], seasonal=[];
  for (let i=0; i<data.length; i+=5) {
    const {e,style,side,width,row} = sources[data[i+3]];
    const x=data[i]/UNIT, z=data[i+2]/UNIT;
    pos.push(x,data[i+1]/UNIT+.012,z);
    const a=x+info.x-e.x, b=z+info.z-e.z;
    const sign = side<0 ? -1 : 1;
    const along = a*e.dx+b*e.dz;
    const across = sign*(b*e.dx-a*e.dz-side+taper(e,along,side,width,row))/width;
    uv.push((style*128+64+96*Math.max(-.5,Math.min(.5,across)))/1024,sign*(e.distance+along)/24);
  }
  for (let i=0; i<faces.length; i+=3) {
    const list = sources[data[5*faces[i]+3]].row.winter===true ? winter : seasonal;
    list.push(faces[i],faces[i+1],faces[i+2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(winter.concat(seasonal));
  geo.userData.winterCount = winter.length;
  geo.userData.ids = [...new Set(sources.map(s => s.row.id))];
  return geo;
}

export function createCycleTracks(rows,ground,blocked,material = cycleMaterial()) {
  const candidates = indexCycles(rows);
  const loaded = new Set();
  let snowy = true;
  function apply(mesh) {
    const g = mesh.geometry;
    g.setDrawRange(0,snowy ? g.userData.winterCount : g.index.count);
    mesh.visible = g.drawRange.count>0;
  }
  return {
    reserve(tile,info) { reserveCycleLanes(candidates(info),tile,info); },
    setSeason(state) {
      snowy = state.snowCover>=.5;
      loaded.forEach(apply);
    },
    add(group,info,tile,finish,surface) {
      const strips = cycleStrips(candidates(info),tile,info,blocked);
      const earth = olmstedStrips(strips,finish);
      // Separate the permanent path from its seasonal bicycle paint.
      for (const strip of earth) strip.style = paint.shared;
      const geo = cycleGeometry(strips,info,ground);
      if (!geo) return;
      const trail = cycleGeometry(earth,info,ground);
      if (trail) {
        const n = trail.attributes.position.count;
        trail.setAttribute('tag',new THREE.BufferAttribute(new Uint8Array(n).fill(1),1));
        trail.setAttribute('wall',new THREE.BufferAttribute(new Uint8Array(n*2),2));
        trail.setAttribute('localHeight',new THREE.BufferAttribute(new Uint8Array(n),1));
        const base = new THREE.Mesh(trail,surface);
        base.receiveShadow = true;
        group.add(base);
        geo.addEventListener('dispose',()=>trail.dispose());
      }
      const mesh = new THREE.Mesh(geo,material);
      mesh.name = 'cycle-tracks';
      mesh.receiveShadow = true;
      apply(mesh);
      loaded.add(mesh);
      geo.addEventListener('dispose',()=>loaded.delete(mesh));
      group.add(mesh);
      return geo;
    },
  };
}
