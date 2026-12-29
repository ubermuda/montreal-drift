// Water shooting out of broken hydrants, and the puddle it leaves. Every drop's path is worked out in the shader from
// the time alone, so a geyser costs two draws and no work per frame. Only the nearest few are drawn.
import * as THREE from 'three';
import { PROP } from './format.js';

const SHOWN = 4; const SEEN = 320; const DROPS = 520;

function water(clock, age) {
  const m = new THREE.MeshLambertMaterial({ color: 0xe4f3ff, emissive: 0x5f86b4, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.clock = clock; s.uniforms.age = age;
    // seed: moment in the cycle, direction, how far out, size. Drops near the middle go highest.
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 seed; uniform float clock, age;')
      .replace('#include <begin_vertex>', `
        float up = mix(14.5, 7.5, seed.z * seed.z) * mix(.55, 1.0, min(1.0, age * 1.6)) * (1.0 + .05 * sin(clock * 5.0));
        float last = up / 6.5; float t = fract(clock / last + seed.x) * last; // back on the ground after 2 * up / 13 seconds
        float out_ = .12 + t * (.25 + 2.0 * seed.z); float a = seed.y * 6.2832;
        float size = seed.w * smoothstep(0.0, .12, t) * (1.0 + .5 * t) * step(t, age);
        vec3 p = position * size; p.y *= 1.3 + 3.2 * abs(up - 13.0 * t) / up;
        vec3 transformed = p + vec3(cos(a) * out_, max(.05, .2 + up * t - 6.5 * t * t), sin(a) * out_);`);
  };
  return m;
}

export function createGeysers(scene, height) {
  const clock = { value: 0 }; const drop = new THREE.OctahedronGeometry(1, 0); const geo = new THREE.InstancedBufferGeometry(); geo.instanceCount = DROPS;
  geo.setAttribute('position', drop.attributes.position).setAttribute('normal', drop.attributes.normal);
  const seed = new Float32Array(DROPS * 4); for (let i = 0; i < DROPS; i++) { const core = i % 5 < 3; seed.set([Math.random(), Math.random(), core ? Math.random() * 0.25 : 0.25 + Math.random() * 0.75, (core ? 0.07 : 0.045) + Math.random() * 0.06], i * 4); }
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  // The puddle: a jagged dark patch with a paler edge, like everything else cut from paper.
  const rim = (r, y) => { const g = new THREE.CircleGeometry(r, 18).rotateX(-Math.PI / 2).translate(0, y, 0); const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = 0.95 + 0.07 * Math.sin((i - 1) / 18 * Math.PI * 6) + 0.05 * Math.cos((i - 1) / 18 * Math.PI * 4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } return g; };
  const wet = (color, opacity, offset) => new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
  const outer = [rim(1, 0.03), wet(0x9cc4ea, 0.75, -3)]; const inner = [rim(0.84, 0.035), wet(0x7fa3dc, 0.6, -4)];
  const slots = Array.from({ length: SHOWN }, () => {
    const age = { value: 0 }; const group = new THREE.Group(); group.visible = false; const jet = new THREE.Mesh(geo, water(clock, age)); jet.frustumCulled = false;
    const puddle = new THREE.Group(); puddle.add(new THREE.Mesh(...outer), new THREE.Mesh(...inner)); for (const m of puddle.children) m.frustumCulled = false; group.add(jet, puddle); scene.add(group); return { age, group, puddle, due: 0 };
  });
  const since = new Map(); const near = []; let first = true;
  return {
    /** hurt: everything damaged, see solid.js. mist(x, z, vx, vz, size) puffs up spray where the water lands. */
    update(dt, time, hurt, x, z, mist) {
      clock.value = time; near.length = 0;
      for (const p of since.keys()) if (!p.broken) since.delete(p);
      for (const p of hurt) {
        if (p.type !== PROP.HYDRANT || !p.broken) continue;
        if (!since.has(p)) since.set(p, time); const d = Math.hypot(p.x - x, p.z - z); if (d < SEEN) near.push([d, p]);
      }
      near.sort((a, b) => a[0] - b[0]);
      slots.forEach((s, i) => {
        const p = near[i]?.[1]; s.group.visible = !!p || first;
        // Drawn once at the start, with no drops out yet and no puddle, so the first real geyser does not wait for its shader.
        if (!p) { s.age.value = -1; s.puddle.scale.setScalar(0.001); return; }
        const age = time - since.get(p); s.age.value = age; s.group.position.set(p.x, height(p.x, p.z), p.z); s.puddle.rotation.y = p.turn; s.puddle.scale.setScalar(0.3 + 4.2 * (1 - Math.exp(-age / 7)));
        s.due += near[i][0] < 90 ? dt * 16 : 0;
        for (; s.due >= 1; s.due--) { const a = Math.random() * 6.3; const r = Math.random() * 2.6; mist(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, Math.cos(a), Math.sin(a), 0.5 + Math.random() * 0.7); }
      });
      first = false;
    },
  };
}
