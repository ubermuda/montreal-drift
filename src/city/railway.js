// Surface tracks in unscaled city metres. The tile owns the geometry, and
// every tile shares one repeating material. No train or collision simulation.
import * as THREE from 'three';
import { surfaceTrack } from './rail-presence.js';
import { PROP, UNIT } from './format.js';
import { railMaterial } from './railway-material.js';

const HALF = 1.8; // estimated ballast shoulder
const key = (x,z) => x + '_' + z;

// Long straight yard tracks can span many tiles. Bound the index search
// and triangle candidate boxes without restarting the sleeper pattern.
function* spans(points,size) {
  for (let i=1; i<points.length; i++) {
    const [x,z] = points[i-1], [u,v] = points[i];
    const count = Math.ceil(Math.hypot(u-x,v-z)/size);
    for (let j=0; j<count; j++) {
      yield [x+(u-x)*j/count,z+(v-z)*j/count,x+(u-x)*(j+1)/count,z+(v-z)*(j+1)/count];
    }
  }
}

function indexTracks(rows, size) {
  const tiles = new Map();
  for (const row of rows) {
    if (!surfaceTrack(row)) continue;
    let previous, distance = 0;
    for (const [x,z,u,v] of spans(row.points,size)) {
      const length = Math.hypot(u-x,v-z);
      if (!(length > 0)) continue;
      const dx = (u-x)/length, dz = (v-z)/length;
      const e = { x,z,dx,dz,length,distance,id:row.id,start:0,end:0,
        x0:Math.min(x,u)-3, x1:Math.max(x,u)+3, z0:Math.min(z,v)-3, z1:Math.max(z,v)+3 };
      // Share a mitre at bends. Limit the extension at short or sharp turns.
      if (previous) {
        const turn = (previous.dx*dz-previous.dz*dx)/Math.max(.5,1+previous.dx*dx+previous.dz*dz);
        if (Math.abs(turn)<.75 && Math.abs(turn)*2*HALF<Math.min(previous.length,length)) {
          previous.end = -turn;
          e.start = turn;
        }
      }
      for (let a=Math.floor(e.x0/size); a<=Math.floor(e.x1/size); a++) {
        for (let b=Math.floor(e.z0/size); b<=Math.floor(e.z1/size); b++) {
          const k = key(a,b);
          if (!tiles.has(k)) tiles.set(k,[]);
          tiles.get(k).push(e);
        }
      }
      previous = e;
      distance += length;
    }
  }
  return info => tiles.get(key(Math.floor(info.x/size),Math.floor(info.z/size)));
}

// Clip a ground triangle to a strip in track coordinates (along, across).
// Interpolate the actual mesh height, including cuts at the terrain grid.
function clip(poly,a,b,c) {
  const out = [];
  let p = poly.at(-1);
  if (!p) return out;
  let u = a*p[0]+b*p[1]+c;
  for (const q of poly) {
    const v = a*q[0]+b*q[1]+c;
    if (u*v<0) {
      const t = u/(u-v);
      out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t]);
    }
    if (v>=0) out.push(q);
    p=q; u=v;
  }
  return out;
}

function geometry(edges,info,data,faces) {
  const pos=[], uv=[], index=[], ids=new Set();
  function strip(poly,e,centre,width,rise,rail) {
    const band = clip(clip(poly,0,1,width-centre),0,-1,width+centre);
    if (band.length<3) return;
    ids.add(e.id);
    const base = pos.length/3;
    for (const [along,across,y] of band) {
      pos.push(e.x-info.x+along*e.dx-across*e.dz,y+rise,e.z-info.z+along*e.dz+across*e.dx);
      // First 3/4 of the atlas is the bed. The remaining quarter is
      // railhead and flangeway, also used on paved level crossings.
      const offset = (across-centre)/width;
      uv.push(rail ? .875+offset*.1 : .375+offset*.375,(e.distance+along)/5.2);
    }
    for (let j=2; j<band.length; j++) index.push(base,base+j-1,base+j);
  }
  for (let i=0; i<faces.length; i+=3) {
    const a=faces[i]*5, b=faces[i+1]*5, c=faces[i+2]*5;
    const kind = data[a+3]>>8;
    if (kind>4 || (data[b+3]>>8)!==kind || (data[c+3]>>8)!==kind) continue;
    const bed = kind===2 || kind===3;
    const x0=info.x+Math.min(data[a],data[b],data[c])/UNIT, x1=info.x+Math.max(data[a],data[b],data[c])/UNIT;
    const z0=info.z+Math.min(data[a+2],data[b+2],data[c+2])/UNIT, z1=info.z+Math.max(data[a+2],data[b+2],data[c+2])/UNIT;
    for (const e of edges) {
      if (e.x1<x0 || e.x0>x1 || e.z1<z0 || e.z0>z1) continue;
      const tri = [a,b,c].map(j => {
        const x=info.x+data[j]/UNIT-e.x, z=info.z+data[j+2]/UNIT-e.z;
        return [x*e.dx+z*e.dz,z*e.dx-x*e.dz,data[j+1]/UNIT];
      });
      if (tri.every(p=>p[1]>HALF) || tri.every(p=>p[1]<-HALF)) continue;
      const poly = clip(clip(tri,1,-e.start,0),-1,e.end,e.length);
      if (poly.length<3) continue;
      if (bed) strip(poly,e,0,HALF,.008,false);
      for (const side of [-1,1]) strip(poly,e,side*.76,.095,bed ? .032 : .012,true);
    }
  }
  if (!index.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.userData.ids = [...ids];
  return geo;
}

export function createRailway(rows,size,material=railMaterial()) {
  const candidates = indexTracks(rows,size);
  return {
    // Keep the original props and their collision bodies in sync. Only
    // clear generated trees and parked cars at the level of the tracks.
    reserve(tile,info,onDeck) {
      const edges = candidates(info);
      if (!edges) return;
      tile.props = tile.props.filter(p => {
        if (p.tree || (p.type!==PROP.CAR && p.type>PROP.LIT_TREE)) return true;
        const x=info.x+p.x, z=info.z+p.z;
        const radius = p.type===PROP.CAR ? 3 : 2;
        return !edges.some(e => {
          const u=x-e.x, v=z-e.z;
          const along=Math.max(0,Math.min(e.length,u*e.dx+v*e.dz));
          return (u-along*e.dx)**2+(v-along*e.dz)**2<radius*radius;
        }) || onDeck(x,z);
      });
    },
    setSeason(state) { material.setSnow(state.snowCover>=.5); },
    add(group,info,data,faces) {
      const edges = candidates(info);
      if (!edges) return;
      const geo = geometry(edges,info,data,faces);
      if (!geo) return;
      const mesh = new THREE.Mesh(geo,material);
      mesh.name = 'railway';
      mesh.receiveShadow = true;
      group.add(mesh);
      return geo;
    },
  };
}
