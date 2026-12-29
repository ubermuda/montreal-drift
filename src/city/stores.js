// Stores you can recognise: signs and shop fronts laid over the ground floor of the real buildings.
//
// brands.js says what a store looks like, public/city/stores.json (from tools/map/make_stores.py) which walls it is on.
// All stores together are three draw calls: solid shapes, light on the snow and the glow around lanterns. Nothing here can be hit:
// whatever hangs below 3 m stays within 40 cm of the wall.
import * as THREE from 'three';
import { liftGeometry } from './elevation.js';
import { propMaterial } from './models.js';
import { BRANDS } from './brands.js';
import { STYLES } from './storestyles.js';
import { createHalos, haloMaterial } from './glow.js';

const STILL = [0, 0, 0];
/** Blocks on a wall or on a sign. A view is an origin and three directions: right, up and out towards whoever reads it. */
export class Blocks {
  /** motion: what is drawn next looks left and right around x, z, at the pace of the third number. 0 stands still. */
  constructor() { this.p = []; this.c = []; this.g = []; this.m = []; this.motion = STILL; this.colours = new Map(); }

  moving(motion, draw) { this.motion = motion; draw(); this.motion = STILL; }

  rgb(hex) { let c = this.colours.get(hex); if (!c) this.colours.set(hex, c = new THREE.Color(hex)); return c; }

  face(view, points, hex, glow = 0) {
    const { o, r, n } = view; const c = this.rgb(hex); const at = points.map((q) => (view.warp ? view.warp(...q) : q)).map(([u, y, d]) => [o[0] + r[0] * u + n[0] * d, y + (view.y ?? 0), o[1] + r[1] * u + n[1] * d]);
    for (let i = 1; i + 1 < at.length; i++) for (const p of [at[0], at[i], at[i + 1]]) { this.p.push(...p); this.c.push(c.r, c.g, c.b); this.g.push(glow); this.m.push(...this.motion); }
  }

  /** Flat, facing the reader. */
  flat(view, u0, u1, y0, y1, d, hex, glow) { this.face(view, [[u0, y0, d], [u1, y0, d], [u1, y1, d], [u0, y1, d]], hex, glow); }
}

const wallView = (f) => { const [c, s] = [Math.cos(f.turn), Math.sin(f.turn)]; return { o: [f.x, f.z], r: [-s, -c], n: [c, -s] }; };

/** list: stores.json. only: one of STYLES for every store, instead of each its own. Returns plain geometry, so tests can look at it without a screen. */
export function buildStores(list, only) {
  const b = new Blocks(); const spots = [];
  list.forEach((s, i) => {
    const look = BRANDS[s.brand]; if (!look) return; const style = STYLES[only ?? look.style];
    s.faces.forEach((f, k) => { const view = wallView(f); style.draw(b, view, f, look, i * 17 + k * 5, k === 0); spots.push({ f, view, hex: look.spill, bright: style.spill }); });
  });
  const solid = new THREE.BufferGeometry(); solid.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)).setAttribute('glow', new THREE.Float32BufferAttribute(b.g, 1)).setAttribute('motion', new THREE.Float32BufferAttribute(b.m, 3));
  const p = []; const q = []; const c = []; const long = 7; const colour = new THREE.Color();
  for (const { f, view: { o, r, n }, hex, bright } of spots) {
    colour.setHex(hex).multiplyScalar(bright); const h = f.width / 2 + 2; const at = (u, d) => { p.push(o[0] + r[0] * u + n[0] * d, 0.05, o[1] + r[1] * u + n[1] * d); q.push(u / h, d / long); c.push(colour.r, colour.g, colour.b); };
    for (const [u, d] of [[-h, 0], [h, long], [-h, long], [-h, 0], [h, 0], [h, long]]) at(u, d);
  }
  const spill = new THREE.BufferGeometry(); spill.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('q', new THREE.Float32BufferAttribute(q, 2)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  for (const g of [solid, spill]) g.computeBoundingSphere(); return { solid, spill, halos: b.halos ?? [] };
}

/** The material of every model, plus animals that look left and right. */
function storeMaterial() {
  const m = propMaterial(); const plain = m.onBeforeCompile; const time = { value: 0 };
  m.onBeforeCompile = (s) => {
    plain(s); s.uniforms.time = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 motion; uniform float time;').replace('#include <begin_vertex>', `#include <begin_vertex>
      if (motion.z != 0.0) { float a = 0.85 * sin(time * motion.z + motion.x); vec2 v = transformed.xz - motion.xy; transformed.xz = motion.xy + vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }`);
  };
  return { material: m, tick: () => { time.value = (performance.now() / 1000) % 3600; } };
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
  const { material, tick } = storeMaterial(); const group = new THREE.Group(); group.name = 'stores';
  const mesh = new THREE.Mesh(solid, material); mesh.onBeforeRender = tick; const light = new THREE.Mesh(spill, spillMaterial()); light.renderOrder = 1;
  group.add(mesh, light); if (halos.length) group.add(createHalos(halos, haloMaterial())); root.add(group);
}
