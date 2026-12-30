// The city's car and what it leaves behind: tyre tracks, powder and lumps of snow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STEP } from '../physics.js';
import { GRAVITY } from './gravity.js';
import { advanceDebris } from './debris.js';
import { createPatch, ROAD_GLOW } from './glow.js';

const paint = (geo, color) => {
  const c = new THREE.Color(color); const n = geo.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
};
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

/** An original low-poly two-door, nose towards -z, about 4.2 x 1.75 m. */
export function createCar3D() {
  const body = 0xf3e4e6; const dark = 0x14122a; const glass = 0x1b2140; const trim = 0x6d1a3a; const snow = 0xe6e0ff;
  // A box whose top is pulled in, for the cabin and the sloped nose.
  const wedge = (w, h, d, x, y, z, color, { side = 0, front = 0, back = 0 }) => {
    const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * side); p.setZ(i, p.getZ(i) + (p.getZ(i) < 0 ? front : -back)); }
    }
    return paint(g.translate(x, y, z), color);
  };
  const shell = mergeGeometries([
    box(1.7, 0.22, 4.1, 0, 0.36, 0, dark), box(1.78, 0.14, 4.24, 0, 0.5, 0, trim),
    wedge(1.76, 0.4, 4.2, 0, 0.77, 0, body, { side: 0.05, front: 0.3, back: 0.05 }),
    wedge(1.54, 0.46, 2.3, 0, 1.2, 0.42, body, { side: 0.17, front: 0.78, back: 0.5 }),
    wedge(1.57, 0.36, 1.7, 0, 1.19, 0.38, glass, { side: 0.14, front: 0.5, back: 0.34 }), // side windows
    // Rear window and windscreen: thin slabs just proud of the cabin.
    paint(new THREE.BoxGeometry(1.24, 0.03, 0.56).rotateX(0.744).translate(0, 1.225, 1.345), glass),
    paint(new THREE.BoxGeometry(1.24, 0.03, 0.8).rotateX(-0.533).translate(0, 1.225, -0.36), glass),
    paint(new THREE.BoxGeometry(0.42, 0.03, 0.025).rotateY(0.5).rotateX(0.744).translate(0.12, 1.225, 1.375), dark), // rear wiper
    wedge(1.0, 0.08, 0.75, 0, 1.46, 0.42, snow, { side: 0.12, front: 0.12, back: 0.12 }), // snow nobody brushed off
    box(1.6, 0.05, 0.24, 0, 1.0, 1.98, body), box(1.66, 0.25, 0.04, 0, 0.78, 2.1, dark), box(0.46, 0.15, 0.04, 0, 0.52, 2.13, 0xcfc8ea),
    box(0.2, 0.13, 0.1, -0.93, 1.06, -0.5, dark), box(0.2, 0.13, 0.1, 0.93, 1.06, -0.5, dark), // mirrors
  ]);
  const paintwork = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); const wheelwork = paintwork.clone();
  const car = new THREE.Group(); const lean = new THREE.Group(); car.add(lean);
  const main = new THREE.Mesh(shell, paintwork); main.castShadow = true; lean.add(main);

  const lights = (w, h, z, xs, color) => { const m = new THREE.MeshBasicMaterial({ color }); lean.add(new THREE.Mesh(mergeGeometries(xs.map((x) => new THREE.BoxGeometry(w, h, 0.05).translate(x, z < 0 ? 0.68 : 0.79, z))), m)); return m; };
  const tail = lights(0.36, 0.17, 2.12, [-0.44, 0.44], 0xff4a40); lights(0.17, 0.17, 2.12, [-0.72, 0.72], 0xffa033); lights(0.38, 0.13, -2.11, [-0.58, 0.58], 0xffe6b0);

  // Light from the car: red haze on the lamps, red on the snow behind, warm on the snow in front.
  const haze = [-0.56, 0.56].map((x) => { const p = createPatch(0xff3038, 1.5, 0.95); p.position.set(x, 0.79, 2.2); lean.add(p); return p; });
  const flat = (hex, w, h, z, falloff) => { const p = createPatch(hex, w, h, falloff); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.05, z); car.add(p); return p; };
  const behind = flat(0x8c1430, 4.2, 5.6, 3.6, 1.6); const ahead = flat(0xc88050, 8, 13, -6.5, 1.8);

  ahead.material.uniforms.power = ROAD_GLOW;
  const tyre = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 12).rotateZ(Math.PI / 2), dark), paint(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 6).rotateZ(Math.PI / 2), 0xb9b0cc),
  ]);
  const wheels = [[-0.8, -1.3], [0.8, -1.3], [-0.8, 1.3], [0.8, 1.3]].map(([x, z]) => {
    const w = new THREE.Mesh(tyre, wheelwork); w.position.set(x, 0.31, z); w.rotation.order = 'YXZ'; w.castShadow = true; car.add(w); return w;
  });
  return {
    group: car, lean, wheels,
    groundLights(on) { behind.visible = ahead.visible = on; },
    /** k: how much the bodywork glows orange. */
    heat(k) { paintwork.emissive.setRGB(0.34 * k, 0.09 * k, 0.012 * k); },
    brake(on) { tail.color.setHex(on ? 0xff8a70 : 0xf0403c); for (const p of haze) p.material.uniforms.power.value = on ? 1.1 : 0.6; behind.material.uniforms.power.value = ROAD_GLOW.value * (on ? 0.9 : 0.55); },
  };
}

/** Tyre tracks: one fixed-size strip of quads per rear wheel, oldest overwritten first. */
export function createTracks(scene, height, max = 3000) {
  const pos = new Float32Array(max * 4 * 3); const shade = new Float32Array(max * 4); const laid = new Float32Array(max * 4); const index = new Uint32Array(max * 6);
  const side = Float32Array.from({ length: max * 4 }, (_, i) => (i % 2 ? 1 : -1));
  for (let i = 0; i < max; i++) index.set([0, 2, 1, 1, 2, 3].map((k) => k + i * 4), i * 6);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage); const sa = new THREE.BufferAttribute(shade, 1).setUsage(THREE.DynamicDrawUsage);
  const la = new THREE.BufferAttribute(laid, 1).setUsage(THREE.DynamicDrawUsage); const clock = { value: 0 };
  geo.setAttribute('position', pa).setAttribute('laid', la).setAttribute('shade', sa).setAttribute('side', new THREE.BufferAttribute(side, 1)).setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { now: clock },
    vertexShader: 'attribute float shade, side, laid; uniform float now; varying float s, e, melted, glow; void main(){ s = shade; e = side; melted = step(.5, laid); glow = melted * exp((laid - now) * 5.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // A dark rut with a paler lip of pushed-up snow on each edge.
    // Laid by a car on fire it is melted down to wet black road, with edges that glow until they cool.
    fragmentShader: `varying float s, e, melted, glow; void main(){ float lip = step(.74, abs(e));
      vec4 snow = vec4(mix(vec3(.23, .17, .44), vec3(.62, .57, .84), lip), s * mix(1.0, .3, lip));
      vec4 wet = vec4(mix(vec3(.07, .05, .17), mix(vec3(.30, .24, .52), vec3(1.0, .5, .12), min(1.0, glow * 1.3)), lip) + vec3(.5, .12, .0) * glow * glow * (1.0 - lip), .92);
      gl_FragColor = mix(snow, wet, melted); }`,
  }));
  mesh.frustumCulled = false; scene.add(mesh);
  const last = [null, null]; let next = 0;
  return {
    /** wheel 0 or 1; (rx, rz) is the unit vector across the tyre's path. */
    add(wheel, x, z, rx, rz, dark, melting = false) {
      const now = { x, z, rx, rz, dark, wide: melting ? 0.36 : 0.21, at: melting ? clock.value : 0 }; const a = last[wheel];
      if (a) {
        const d = Math.hypot(x - a.x, z - a.z);
        if (d < 0.3) return;
        if (d < 4) {
          let i = next * 4;
          for (const q of [a, now]) for (const s of [-q.wide, q.wide]) { const px = q.x + q.rx * s, pz = q.z + q.rz * s; pos.set([px, height(px, pz) + 0.025, pz], i * 3); shade[i] = q.dark; laid[i] = now.at; i++; }
          pa.addUpdateRange(next * 12, 12); sa.addUpdateRange(next * 4, 4); la.addUpdateRange(next * 4, 4); pa.needsUpdate = sa.needsUpdate = la.needsUpdate = true; next = (next + 1) % max;
        }
      }
      last[wheel] = now;
    },
    /** Seconds, for cooling. */
    tick(time) { clock.value = time + 1; },
    clear() { this.lift(); pos.fill(0); pa.needsUpdate = true; next = 0; },
    lift() { last[0] = last[1] = null; },
  };
}

const jitter = () => Math.random() - 0.5;

/** Powder: soft puffs that swell and fade behind the tyres. */
export function createSpray(scene, height, max = 420, surface = () => height) {
  const floors = new Array(max);
  const pos = new Float32Array(max * 3); const life = new Float32Array(max); const vel = new Float32Array(max * 3); const size = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  const attrs = [['position', pos, 3], ['life', life, 1], ['size', size, 1]].map(([n, a, k]) => {
    const b = new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, b); return b;
  });
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
    vertexShader: `attribute float life, size; varying float a; uniform float h;
      void main(){ a = life; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = life > 0.0 ? min(h * size * (1.9 - 1.3 * life) / -mv.z, h * .3) : 0.0; gl_Position = projectionMatrix * mv; }`,
    // Pale on top, violet underneath: each puff looks lit from above.
    fragmentShader: `varying float a; void main(){ vec2 p = gl_PointCoord - .5; float d = length(p) * 2.0;
      gl_FragColor = vec4(mix(vec3(.95, .89, 1.0), vec3(.62, .54, .84), smoothstep(-.25, .4, p.y)), smoothstep(1.0, .45, d) * a * .5); }`,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.renderOrder = 1; scene.add(points);
  let next = 0;
  return {
    mat,
    clear() { life.fill(0); next = 0; },
    emit(x, z, vx, vz, big) {
      const i = next; next = (next + 1) % max;
      floors[i] = surface();
      x += jitter()*.4; z += jitter()*.4;
      pos.set([x, floors[i](x,z) + 0.2, z], i * 3); vel.set([vx + jitter() * 2, 0.6 + Math.random() * 1.5, vz + jitter() * 2], i * 3);
      life[i] = 1; size[i] = big * (0.7 + Math.random() * 0.6);
    },
    update(dt) {
      // Analytic linear drag. Fine powder approaches a terminal settling
      // speed near 1.4 m/s instead of rising continuously until it fades.
      const drag = Math.exp(-dt*2.5), travel = (1-drag)/2.5;
      const vertical = Math.exp(-dt*7), terminal = GRAVITY/7;
      for (let i = 0; i < max; i++) {
        if (life[i] <= 0) continue;
        const k = i*3;
        pos[k] += vel[k]*travel; pos[k+2] += vel[k+2]*travel;
        vel[k] *= drag; vel[k+2] *= drag;
        pos[k+1] += (vel[k+1]+terminal)*(1-vertical)/7-terminal*dt;
        vel[k+1] = (vel[k+1]+terminal)*vertical-terminal;
        life[i] = pos[k+1] <= floors[i](pos[k],pos[k+2]) ? 0 : Math.max(0,life[i]-dt*1.3);
      }
      for (const a of attrs) a.needsUpdate = true;
    },
  };
}

/** Lumps of snow kicked up by the tyres: they tumble, bounce once or twice and melt away. */
export function createChunks(scene, height, max = 90, surface = () => height) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0).scale(1, 0.75, 1.2), new THREE.MeshLambertMaterial({ color: 0xf4f0ff, flatShading: true }), max);
  mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh);
  const list = Array.from({ length: max }, () => ({ life: 0, size: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 }));
  const o = new THREE.Object3D(); o.scale.setScalar(0); o.updateMatrix(); for (let i = 0; i < max; i++) mesh.setMatrixAt(i, o.matrix);
  let next = 0;
  return {
    clear() {
      o.scale.setScalar(0); o.updateMatrix();
      for (const [i, c] of list.entries()) { c.life = 0; mesh.setMatrixAt(i, o.matrix); }
      mesh.instanceMatrix.needsUpdate = true; next = 0;
    },
    emit(x, z, vx, vz, y = 0.15) {
      const floor = surface();
      Object.assign(list[next], { surface:floor, life:8, remaining:0, angle:0, settled:false, size: 0.04 + Math.random() ** 2 * 0.11, x, y:floor(x,z)+y, z, vx: vx + jitter() * 4, vy: 1.5 + Math.random() * 3, vz: vz + jitter() * 4, spin: jitter() * 16 }); next = (next + 1) % max;
    },
    update(dt) {
      let moved = false;
      for (let i = 0; i < max; i++) {
        const c = list[i]; if (c.life <= 0) continue;
        c.remaining += dt;
        while (c.remaining >= STEP-1e-10 && c.life > 0) {
          c.remaining -= STEP; c.life -= STEP;
          if (c.settled) continue;
          c.angle += c.spin*STEP;
          const supported = advanceDebris(c,STEP,c.size*.86,.32,.55);
          if (supported) {
            c.spin *= Math.exp(-12*STEP);
            c.life = Math.min(c.life,.6);
            c.settled = !c.vx && !c.vz && !c.vy;
          }
        }
        o.position.set(c.x,c.y,c.z); o.rotation.set(c.angle,i,c.angle*.7); o.scale.setScalar(c.size * Math.max(0, Math.min(1, c.life * 4))); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); moved = true;
      }
      if (moved) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
