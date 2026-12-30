// All distances in map metres. A short sample of the row replaces dozens of
// repeated bays. The withdrawal side is local +z, along the clear aisle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { offline } from './bixi-feed.js';
import { align } from './elevation.js';
import { UNIT } from './format.js';
import { box, paint } from './models.js';

const steel = 0x9696a9, charcoal = 0x29263e, tyre = 0x15132a, red = 0xc92c45;
const snow = 0xece8ff, mint = 0x81ffca;
const half = n => 0.45 + n * 0.37;
const slot = (i,n) => 0.45 + (i-(n-1)/2) * 0.74;
function index(rows) {
  const byFile = new Map();
  for (const s of rows) {
    if (!s.active || !s.dock) continue;
    if (!byFile.has(s.file)) byFile.set(s.file, []);
    byFile.get(s.file).push(s);
  }
  return byFile;
}

function bicycle() {
  // Ten-sided tyres with open centres, a step-through frame, front carrier
  // and a red skirt guard on the rear wheel. No decals.
  const wheel = z => paint(new THREE.TorusGeometry(0.286, 0.036, 4, 10)
    .rotateY(Math.PI/2).translate(0, 0.322, z), tyre);
  function bar(y,z,h,t,r,color) {
    const length = Math.hypot(t-z,h-y);
    return box(r,length,r,0,0,0,color).rotateX(Math.atan2(t-z,h-y)).translate(0,(y+h)/2,(z+t)/2);
  }
  return mergeGeometries([
    wheel(-0.43), wheel(0.52),
    paint(new THREE.CylinderGeometry(0.285,0.285,0.085,6,1,false,0,Math.PI)
      .rotateZ(Math.PI/2).translate(0,0.33,0.52),red),
    box(0.22,0.045,0.08,0,0.28,0.09,tyre),
    bar(0.56,0.49,0.6,0.69,0.047,charcoal),
    bar(0.32,-0.43,1,-0.31,0.068,charcoal),
    bar(0.75,-0.35,0.31,0.09,0.1,steel),
    bar(0.31,0.09,0.88,0.22,0.057,steel),
    bar(0.31,0.09,0.32,0.52,0.062,charcoal),
    bar(0.67,0.16,0.32,0.52,0.066,steel),
    box(0.21,0.07,0.25,0,0.89,0.22,tyre),
    box(0.55,0.05,0.055,0,1,-0.31,charcoal),
    box(0.37,0.16,0.26,0,0.79,-0.49,charcoal),
    box(0.39,0.035,0.28,0,0.88,-0.49,steel),
    box(0.09,0.05,0.04,0,0.61,0.69,0xff3444,0.8),
  ]);
}

function rack(n, simple) {
  const x = -half(n)+0.42;
  const parts = [
    box(2*half(n),0.13,1.77,0,-0.025,0,steel),
    box(0.55,1.97,0.43,x,1,-0.22,charcoal),
    box(0.58,0.28,0.46,x,1.89,-0.22,red),
    box(0.64,0.07,0.54,x,2.06,-0.22,snow),
  ];
  if (simple) parts.push(box(n*0.74,0.61,0.38,0.45,0.34,-0.62,charcoal));
  else {
    parts.push(box(0.4,0.49,0.04,x,1.37,0,0xa7d9ff,0.65),
      box(0.29,0.09,0.07,x,0.97,0,steel), box(0.25,0.04,0.06,x,1.69,0,mint,1));
    for (let i=0; i<n; i++) {
      const sx = slot(i,n);
      parts.push(box(0.19,0.65,0.25,sx,0.36,-0.74,charcoal),
        box(0.23,0.12,0.26,sx,0.68,-0.74,red),
        box(0.1,0.04,0.02,sx,0.65,-0.605,mint,0.9));
    }
  }
  return mergeGeometries(parts);
}

export function displayedBikes(s) {
  if (!s.active || !s.dock || !s.bikes) return 0;
  const n = s.dock[3];
  return Math.min(n, s.bikes, Math.max(1, Math.round(n*s.bikes/s.capacity)));
}

// Each streamed tile owns a small removable set of racks. The live switch
// changes station membership without changing city buffers or road traffic.
export function createBixi(material, ground, scale, solids, sidewalks) {
  const tiles = new Map();
  let byFile = index(offline.stations);
  const bike = bicycle();
  const racks = new Map();
  function model(n, simple) {
    const key = simple ? -n : n;
    if (!racks.has(key)) racks.set(key, rack(n, simple));
    return new THREE.Mesh(racks.get(key), material);
  }

  function install(tile, stations) {
    for (const s of stations) {
      const [x,z,turn,n] = s.dock, c = Math.cos(turn), d = Math.sin(turn);
      const lod = new THREE.LOD();
      lod.name = 'bixi:' + s.id;
      lod.position.set(x-tile.info.x, ground(x,z), z-tile.info.z);
      align(lod,ground,x,z,turn);
      const near = model(n,false);
      const count = displayedBikes(s);
      if (count) {
        const bikes = new THREE.InstancedMesh(bike,material,count);
        const matrix = new THREE.Matrix4();
        for (let i=0; i<count; i++) {
          const bay = Math.floor((i+0.5)*n/count);
          bikes.setMatrixAt(i,matrix.makeTranslation(slot(bay,n),0.04,0));
        }
        near.add(bikes);
      }
      lod.addLevel(near,0);
      lod.addLevel(model(n,true),110*scale,0.1);
      lod.addLevel(new THREE.Group(),330*scale,0.1);
      tile.group.add(lod);

      const a = half(n), corners = [];
      for (const [u,v] of [[-a,-0.89],[-a,0.89],[a,0.89],[a,-0.89]]) {
        corners.push((x-tile.info.x+u*c+v*d)*UNIT, (z-tile.info.z+v*c-u*d)*UNIT);
      }
      const body = solids.addTile({ corners, ringSizes:[4], streets:[] }, tile.info.x, tile.info.z);
      tile.items.push({ lod, body, station:s });
      // Keep the entire tractor, including the blade, outside this rack.
      for (const r of tile.runs) {
        const dx = x*scale-r.x, dz = z*scale-r.z;
        const t = Math.max(0,Math.min(r.length,dx*r.dx+dz*r.dz));
        if (Math.hypot(dx-r.dx*t,dz-r.dz*t) < Math.hypot(a,0.89)*scale+1.7) sidewalks.delete(r);
      }
    }
  }

  function clear(tile) {
    for (const {lod,body} of tile.items) {
      solids.removeTile(body);
      tile.group.remove(lod);
      lod.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    }
    tile.items.length = 0;
  }

  const signature = s => [s.id,...s.dock,displayedBikes(s)].join(',');
  return {
    add(group,info,runs) {
      const tile = { group, info, runs, items:[] };
      tiles.set(info.file,tile);
      install(tile,byFile.get(info.file) ?? []);
    },
    drop(info) {
      const tile = tiles.get(info.file);
      clear(tile);
      tiles.delete(info.file);
    },
    replace(rows, car) {
      byFile = index(rows);
      for (const [file,tile] of tiles) {
        // A seasonal change must never create a new wall under the player.
        // Reconsider skipped sites at the next refresh or tile load.
        const next = (byFile.get(file) ?? []).filter(s => !car ||
          Math.hypot(s.dock[0]*scale-car.x,s.dock[1]*scale-car.z) > 4*scale+3 ||
          tile.items.some(({station}) => station.dock === s.dock));
        if (tile.items.length === next.length && next.every((s,i) => signature(s) === signature(tile.items[i].station))) continue;
        clear(tile);
        for (const r of tile.runs) sidewalks.add(r);
        install(tile,next);
      }
    },
  };
}
