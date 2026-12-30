// Mapped outlines and fence runs. Interior paint and equipment are estimates (docs/sports.md).
import * as THREE from 'three';
import { drape } from './elevation.js';
import { layout } from './sports-layout.js';
import { outside } from './plain.js';
import { UNIT } from './format.js';
import fields from './sports.json' with { type: 'json' };

const grass = 0, hard = 1, sand = 2, clay = 3, white = 4, steel = 5, orange = 6;
const palette = [0x518766, 0x387e92, 0xd1ae83, 0xb06646, 0xfff8e5, 0x364254, 0xff653b];
const snowy = [0xa7baca, 0x899ec0, 0xc4bbc6, 0xb69fa5, ...palette.slice(4)];
const tau = 2 * Math.PI;

export function createSports(ground) {
  const snow = { value: 1 };
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.cover = snow;
    shader.vertexShader = 'attribute vec3 winter; uniform float cover; varying vec2 lattice;\n' + shader.vertexShader.replace(
      '#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(color, winter, cover); lattice = uv;');
    shader.fragmentShader = 'varying vec2 lattice;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (lattice.x >= 0.) {
        vec2 d = abs(fract(lattice + .5) - .5);
        if (min(d.x,d.y) > .075 || max(fwidth(lattice.x),fwidth(lattice.y)) > .85) discard;
      }`);
  };
  // A pitch can cross a tile edge. Remove generic tree props in its interior
  // before the tile creates either instances or collision bodies.
  const footprints = new Map();
  for (const rows of Object.values(fields)) for (const { sport, points } of rows) {
    if (sport === 'fence') continue;
    const ring = Array.from({ length: points.length/2 }, (_,i) => points.slice(2*i,2*i+2));
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const tile = v => Math.floor(v/250)*250+125;
    for (let x=tile(Math.min(...xs));x<=Math.max(...xs);x+=250) {
      for (let z=tile(Math.min(...zs));z<=Math.max(...zs);z+=250) {
        const key = String([x,z]);
        if (!footprints.has(key)) footprints.set(key,[]);
        footprints.get(key).push(ring);
      }
    }
  }
  return {
    reserve(tile, info) {
      const rings = footprints.get(String([info.x,info.z]));
      if (rings) tile.props = tile.props.filter(p => p.type > 2 || !rings.some(r => outside(r,info.x+p.x,info.z+p.z)<0));
    },
    setSeason(state) { snow.value = state.snowCover; },
    add(group, info, tile) {
      const rows = fields[[info.x, info.z]];
      if (!rows) return;
      const { geometry, corners } = buildSports(rows, info, ground);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      group.add(mesh);
      if (corners.length) {
        tile.ringSizes = [...tile.ringSizes, ...Array(corners.length / 8).fill(4)];
        tile.corners = [...tile.corners, ...corners];
      }
      return geometry;
    },
  };
}

const summer = palette.map(c => new THREE.Color(c)), winter = snowy.map(c => new THREE.Color(c));
export function buildSports(rows, info, ground) {
  const position = [], color = [], frost = [], uv = [], corners = [];
  const flat = [], indices = [];
  function vertex(x, y, z, tint, u = -1, v = -1) {
    position.push(x, y, z);
    summer[tint].toArray(color, color.length);
    winter[tint].toArray(frost, frost.length);
    uv.push(u, v);
  }
  function paint(points, tint, height = .035, triangles = [0,1,2, 0,2,3]) {
    const start = flat.length / 4;
    for (const [x,z] of points) flat.push((x-info.x)*UNIT, 0, (z-info.z)*UNIT, tint + height);
    for (const i of triangles) indices.push(start+i);
  }
  function quad(a,b,c,d,tint, width = 0, height = 0) {
    const u = width ? 0 : -1;
    for (const [p,s,t] of [[a,u,0],[b,width,0],[c,width,height],[a,u,0],[c,width,height],[d,u,height]]) {
      vertex(p[0]-info.x, ground(p[0],p[1])+p[2], p[1]-info.z, tint, width ? s : -1,t);
    }
  }
  function strip([x,z],[X,Z],width) {
    const k = width / (2 * Math.hypot(X-x,Z-z) || 1);
    const a = (Z-z)*k, b = (x-X)*k;
    return [[x+a,z+b],[x-a,z-b],[X-a,Z-b],[X+a,Z+b]];
  }
  function beam(a,b,base,top,width,tint,solid = false) {
    const ring = strip(a,b,width);
    for (let i=0; i<4; i++) {
      const p = ring[i], q = ring[(i+1)%4];
      quad([...p,base],[...q,base],[...q,top],[...p,top],tint);
    }
    quad(...ring.map(p => [...p,top]),tint);
    if (solid) for (const [x,z] of ring) corners.push((x-info.x)*UNIT,(z-info.z)*UNIT);
  }
  function net(a,b,base,top,step) {
    const dx = b[0]-a[0], dz = b[1]-a[1], length = Math.hypot(dx,dz);
    if (length < .1) return;
    const n = Math.ceil(length / step);
    for (let i=0;i<n;i++) {
      const at = t => [a[0]+dx*t/n,a[1]+dz*t/n];
      const p = at(i), q = at(i+1);
      quad([...p,base],[...q,base],[...q,top],[...p,top],steel,length/n*6,(top-base)*6);
      beam(p,q,top-.065,top,.075,base ? white : steel,true);
      for (const [x,z] of i ? [q] : [p,q]) beam([x-.055,z],[x+.055,z],0,top+.05,.11,steel);
    }
  }
  for (const row of rows) {
    const { points, sport, x, z } = row;
    const ring = Array.from({ length: points.length/2 }, (_,i) => points.slice(2*i,2*i+2));
    if (sport === 'fence') {
      for (let i=1;i<ring.length;i++) net(ring[i-1],ring[i],0,2.8,4);
      continue;
    }
    const tint = ['boules','beachvolleyball'].includes(sport) ? sand :
      ['tennis','basketball','pickleball'].includes(sport) ? hard : grass;
    paint(ring,tint,.035,THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(...p)),[]).flat());
    const kind = layout(row);
    if (!kind) continue;
    const [l,w,angle] = row.frame ?? [0,0,0];
    const c = Math.cos(angle), s = Math.sin(angle);
    const point = (u,v) => [x+c*u-s*v,z+s*u+c*v];
    const line = (a,b,width=.125) => paint(strip(a,b,width),white,.065);
    const mark = (a,b,u,v) => line(point(a,b),point(u,v));
    const box = (a,b,u,v) => { mark(a,b,u,b); mark(u,b,u,v); mark(u,v,a,v); mark(a,v,a,b); };
    function circle(u,v,r) {
      const at = i => point(u+r*Math.cos(i*tau/32),v+r*Math.sin(i*tau/32));
      for (let i=0;i<32;i++) line(at(i),at(i+1));
    }
    if (kind === 'diamond') {
      // Each mapped home corner lies between the long foul edges.
      const west = row.id === 189081238;
      const home = ring[west ? 3 : 23], left = ring[west ? 0 : 19], right = ring[west ? 5 : 0];
      const base = (a,b) => home.map((v,i) => v+(left[i]-v)*a+(right[i]-v)*b);
      const diamond = [[.065,.065],[.32,.065],[.32,.32],[.065,.32]];
      paint([[.03,.03],[.39,.03],[.39,.24],[.34,.34],[.24,.39],[.03,.39]].map(p => base(...p)),clay,.05,[0,1,2,0,2,3,0,3,4,0,4,5]);
      for (const [a,b] of diamond) paint([[a,b],[a+.009,b],[a+.009,b+.009],[a,b+.009]].map(p => base(...p)),white,.075);
      line(base(.065,.065),base(.9,.065)); line(base(.065,.065),base(.065,.9));
      continue;
    }
    const a = l/2-.25, b = w/2-.18;
    box(-a,-b,a,b);
    if (kind === 'tennis' || kind === 'pickleball' || kind === 'volleyball') {
      const high = kind === 'volleyball';
      net(point(0,-b),point(0,b),high ? 1.4 : .08,high ? 2.4 : .96,20);
      if (kind === 'tennis') {
        box(-a,-b*.75,a,b*.75);
        mark(-a*.54,0,a*.54,0);
      }
      for (const sign of [-1,1]) {
        const end = sign*a*(kind === 'tennis' ? .54 : .32), side = kind === 'tennis' ? b*.75 : b;
        if (!high) mark(end,-side,end,side);
        if (kind === 'pickleball') mark(end,0,sign*a,0);
      }
      continue;
    }
    mark(0,-b,0,b);
    circle(0,0,Math.min(9.15,b*.27));
    for (const sign of [-1,1]) {
      const end = sign*a;
      if (kind === 'soccer') {
        const half = Math.min(3.66,b*.16);
        box(end,-b*.55,end*.68,b*.55);
        box(end,-b*.27,end*.89,b*.27);
        const front = end-sign*1.2;
        net(point(end,-half),point(end,half),0,2.25,10);
        for (const side of [-half,half]) {
          net(point(end,side),point(front,side),0,2.25,3);
          beam(point(front,side-.07),point(front,side+.07),0,2.3,.14,white);
        }
        beam(point(front,-half),point(front,half),2.15,2.3,.14,white);
      } else {
        box(end,-2.4,end-sign*5.8,2.4);
        circle(end-sign*5.8,0,1.8);
        beam(point(end,-.09),point(end,.09),0,3.5,.18,steel,true);
        beam(point(end-sign*.9,-.9),point(end-sign*.9,.9),2.9,4,.09,white);
        beam(point(end,0),point(end-sign*.9,0),3.3,3.45,.14,steel);
        const rim = i => point(end-sign*(1.15+.23*Math.cos(i*tau/10)),.23*Math.sin(i*tau/10));
        for (let i=0;i<10;i++) beam(rim(i),rim(i+1),3,3.06,.045,orange);
      }
    }
  }
  const { data, faces } = drape(flat,indices,info.x,info.z,ground);
  // drape inserts new vertices on terrain seams at zero local height.
  // Carry the lift with the face tag so those vertices keep the same clearance.
  for (const i of faces) {
    const tag = data[i*5+3], tint = Math.floor(tag);
    vertex(data[i*5]/UNIT,data[i*5+1]/UNIT+tag-tint,data[i*5+2]/UNIT,tint);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name,values,size] of [['position',position,3],['color',color,3],['winter',frost,3],['uv',uv,2]]) {
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
  }
  geometry.computeVertexNormals();
  return { geometry, corners };
}
