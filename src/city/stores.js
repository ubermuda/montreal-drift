// Stores you can recognise: signs and shop fronts laid over the ground floor of the real buildings.
//
// brands.js identifies each shop, storestyles.js draws it, public/city/stores.json (from tools/map/make_stores.py) which walls it is on.
// The eight custom stores together are three draw calls. Sign relief has no collision. Raised bank access is separate.
// Whatever hangs below 3 m stays within 40 cm of the wall.
import * as THREE from 'three';
import { liftGeometry } from './elevation.js';
import { propMaterial } from './models.js';
import { PROCEDURAL_STOREFRONTS } from './procedural-storefronts.js';
import { BANK_FRONTAGES } from './bank-frontages.js';
import { addBankAccess } from './bank-access.js';
import { drawBank } from './bank-display.js';
import { CAFE_FRONTAGES, drawCafeFrontage } from './cafe-frontages.js';
import { drawStorefront } from './storefront-display.js';
import { UNIT } from './format.js';
import { BRANDS } from './brands.js';
import { shopfront } from './shopfront.js';
import { FRONTS } from './storestyles.js';
import { createHalos, haloMaterial } from './glow.js';

/** Blocks on a wall or on a sign. A view is an origin and three directions: right, up and out towards whoever reads it. */
export class Blocks {
  constructor() { this.p = []; this.c = []; this.g = []; this.halos = []; this.colours = new Map(); }

  rgb(hex) { let c = this.colours.get(hex); if (!c) this.colours.set(hex, c = new THREE.Color(hex)); return c; }

  face(view, points, hex, glow = 0) {
    const { o, r, n } = view; const c = this.rgb(hex); const at = points.map(([u, y, d]) => [o[0] + r[0] * u + n[0] * d, y, o[1] + r[1] * u + n[1] * d]);
    for (let i = 1; i + 1 < at.length; i++) for (const p of [at[0], at[i], at[i + 1]]) { this.p.push(...p); this.c.push(c.r, c.g, c.b); this.g.push(glow); }
  }

  /** Flat, facing the reader. */
  flat(view, u0, u1, y0, y1, d, hex, glow) { this.face(view, [[u0, y0, d], [u1, y0, d], [u1, y1, d], [u0, y1, d]], hex, glow); }
}

const wallView = (f) => { const [c, s] = [Math.cos(f.turn), Math.sin(f.turn)]; return { o: [f.x, f.z], r: [-s, -c], n: [c, -s] }; };

function solidGeometry(b) {
  const solid = new THREE.BufferGeometry(); solid.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)).setAttribute('glow', new THREE.Float32BufferAttribute(b.g, 1));
  return solid;
}

const byTile = new Map();
// The reviewed bank treatment replaces the older generic Monk door in place.
const fronts = new Map([...PROCEDURAL_STOREFRONTS, ...CAFE_FRONTAGES, ...BANK_FRONTAGES].map(f => [f.id,f]));
for (const shop of fronts.values()) {
  if (!byTile.has(shop.file)) byTile.set(shop.file, []);
  byTile.get(shop.file).push(shop);
}

// Test the visible index after custom buildings have removed their plain walls.
// Require a ground-level triangle with both endpoints on the reviewed plane,
// facing the same direction and spanning the entire shop. Never seek a substitute.
export function fitsStorefront(verts, index, f) {
  // At Marché Central the entrance is a shared vertex on two collinear
  // segments. Require each complete half down to that measured seam.
  let left = false, right = false;
  const c = Math.cos(f.turn), s = Math.sin(f.turn);
  const along = i => -(verts[i]/UNIT-f.x)*s - (verts[i+2]/UNIT-f.z)*c;
  const depth = i => (verts[i]/UNIT-f.x)*c - (verts[i+2]/UNIT-f.z)*s;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i+2]*4, b = index[i+1]*4;
    if (verts[a+3] < 16*256 || verts[a+1] || verts[index[i]*4+1] || verts[b+1] < (f.lintel ?? 4.02)*UNIT) continue;
    if (Math.abs(depth(a)) >= .005 || Math.abs(depth(b)) >= .005) continue;
    if (along(a) <= -f.width/2 && along(b) >= f.width/2) return true;
    if (f.seam) {
      if (along(a) <= -f.width/2 && Math.abs(along(b)) < .001) left = true;
      if (along(b) >= f.width/2 && Math.abs(along(a)) < .001) right = true;
    }
  }
  return left && right;
}

// Only the two stair tiles need to cut back the decorative snow ridge.
export function reserveBankAccess(info, tile) {
  const stair = byTile.get(info.file)?.find(f => f.steps);
  if (!stair) return;
  const f = { ...stair, x:stair.x-info.x, z:stair.z-info.z };
  if (!fitsStorefront(tile.verts,tile.index,f)) return;
  const radius = f.finish==='mount' ? 5 : 3;
  return (x,z) => Math.hypot(x-f.x,z-f.z)<radius;
}

export function drawTileStore(blocks, face) {
  const bank = face.style==='bank' && fronts.get(face.id);
  if (bank) return drawBank(shopfront(blocks, wallView(face), face.width), bank);
  const draw = face.style === 'grill' || face.style === 'roast' ? drawCafeFrontage : drawStorefront;
  draw(shopfront(blocks, wallView(face), face.width), face);
}

export function buildTileStores(info, verts, index, ground, scene) {
  const shops = byTile.get(info.file);
  if (!shops) return null;
  const b = new Blocks();
  const raised = [];
  for (const shop of shops) {
    const f = { ...shop, x: shop.x-info.x, z: shop.z-info.z };
    if (!fitsStorefront(verts, index, f)) continue;
    drawTileStore(b, f);
    if (scene && f.steps) raised.push(f);
  }
  if (!b.p.length) return null;
  const geometry = solidGeometry(b);
  liftGeometry(geometry, ground, info.x, info.z);
  for (const f of raised) addBankAccess(scene, info, f, ground, geometry);
  return geometry;
}

// Batch custom storefronts into a single mesh, plus snow spill and halos.
export function buildStores(list) {
  const b = new Blocks(); const spots = [];
  for (const { brand, faces } of list) {
    const look = BRANDS[brand];
    if (!Object.hasOwn(FRONTS, brand) || !look) continue;
    faces.forEach((f, i) => {
      const view = wallView(f);
      FRONTS[brand](shopfront(b, view, f.width), look.name, i === 0);
      spots.push({ f, view, hex: look.spill });
    });
  }
  const solid = solidGeometry(b);
  const p = []; const q = []; const c = []; const long = 7; const colour = new THREE.Color();
  for (const { f, view: { o, r, n }, hex } of spots) {
    colour.setHex(hex).multiplyScalar(0.8); const h = f.width / 2 + 2; const at = (u, d) => { p.push(o[0] + r[0] * u + n[0] * d, 0.05, o[1] + r[1] * u + n[1] * d); q.push(u / h, d / long); c.push(colour.r, colour.g, colour.b); };
    for (const [u, d] of [[-h, 0], [h, long], [-h, long], [-h, 0], [h, 0], [h, long]]) at(u, d);
  }
  const spill = new THREE.BufferGeometry(); spill.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('q', new THREE.Float32BufferAttribute(q, 2)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  for (const g of [solid, spill]) g.computeBoundingSphere(); return { solid, spill, halos: b.halos };
}

const spillMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  vertexShader: `attribute vec2 q; attribute vec3 color; varying vec2 at; varying vec3 c; varying float far;
    void main(){ at = q; c = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); far = smoothstep(280.0, 60.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 at; varying vec3 c; varying float far;
    void main(){ float v = (1.0 - smoothstep(.7, 1.0, abs(at.x) + at.y * .15)) * (1.0 - at.y); v = floor(v * 4.0 + .5) / 4.0; gl_FragColor = vec4(c * v * .26 * far, 1.0); }`,
});

/** Adds the stores once their list has arrived. Without stores.json the street just keeps its plain shop fronts. */
export async function createStores(root, url, height) {
  const list = await fetch(`${url}stores.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []); if (!list.length) return;
  const { solid, spill, halos } = buildStores(list);
  liftGeometry(solid, height); liftGeometry(spill, height);
  for (const p of halos) p.y += height(p.x, p.z);
  const group = new THREE.Group(); group.name = 'stores';
  const mesh = new THREE.Mesh(solid, propMaterial()); const light = new THREE.Mesh(spill, spillMaterial()); light.renderOrder = 1;
  group.add(mesh, light); if (halos.length) group.add(createHalos(halos, haloMaterial())); root.add(group);
}
