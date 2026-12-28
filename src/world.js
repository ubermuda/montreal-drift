import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HALF = 300; // the lot is a 600 m square
export const START = { x: 0, z: 270 };

// Small fixed-seed generator, so the lot is the same every time.
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const paint = (geo, color) => {
  const c = new THREE.Color(color); const n = geo.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
};
const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

function snowTexture(renderer) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const img = g.createImageData(256, 256); const r = random(7);
  for (let i = 0; i < 256 * 256; i++) {
    const n = r(); const v = 196 + n * 34 + (n > 0.985 ? 25 : 0);
    img.data.set([v * 0.93, v * 0.9, Math.min(255, v * 1.06), 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.repeat.set(1 / 24, 1 / 24); // one tile is 24 m
  return t;
}

const flat = (w, d, x, z, y = 0.01) => {
  const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
  const p = g.attributes.position; const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i));
  return g;
};

export function createWorld(renderer) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x7a4c8c, 60, 480);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float h;
      void main(){
        vec3 c = mix(vec3(1.0,.60,.42), vec3(.80,.36,.56), smoothstep(-.02,.07,h));
        c = mix(c, vec3(.36,.20,.50), smoothstep(.05,.22,h));
        c = mix(c, vec3(.10,.07,.24), smoothstep(.2,.65,h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -1;
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0x9a86e0, 0xc090c0, 2.2));
  const sun = new THREE.DirectionalLight(0xffa58a, 1.6);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 90 });
  scene.add(sun, sun.target);

  const tex = snowTexture(renderer);
  const ground = new THREE.Mesh(flat(1400, 1400, 0, 0, 0), new THREE.MeshLambertMaterial({ map: tex, color: 0xd6cdf5 }));
  ground.receiveShadow = true; scene.add(ground);

  // A straight with two cross streets: somewhere to compare corners.
  const roads = mergeGeometries([
    flat(14, HALF * 2, 0, 0), flat(HALF * 2, 12, 0, 60, 0.012), flat(HALF * 2, 12, 0, -120, 0.012),
  ]);
  const road = new THREE.Mesh(roads, new THREE.MeshLambertMaterial({
    map: tex, color: 0x9a8fc8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
  road.receiveShadow = true; scene.add(road);

  // Distance posts every 50 m, lamps, cones, and the snowbank around the edge.
  const solid = []; const glow = [];
  for (let d = 50; d <= 500; d += 50) {
    const z = START.z - d;
    for (const x of [-8.5, 8.5]) {
      solid.push(box(0.3, 1.6, 0.3, x, 0.8, z, d % 100 ? 0xffb070 : 0xff5a4a));
    }
  }
  for (let z = 240; z > -HALF; z -= 60) {
    solid.push(box(0.2, 7, 0.2, 11, 3.5, z, 0x2b2346), box(2.2, 0.15, 0.15, 10, 7, z, 0x2b2346));
    glow.push(box(0.7, 0.2, 0.35, 9, 6.9, z, 0xffd08a));
  }
  const banks = [];
  const r = random(42);
  for (let i = -HALF; i <= HALF; i += 10) {
    for (const [x, z] of [[i, HALF + 5], [i, -HALF - 5], [HALF + 5, i], [-HALF - 5, i]]) {
      const s = 5 + r() * 3;
      banks.push(paint(new THREE.IcosahedronGeometry(s, 1).scale(1.4, 0.55, 1.4).translate(x, 0, z), 0xd9d0f5));
    }
  }
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  scene.add(new THREE.Mesh(mergeGeometries(solid), lambert));
  scene.add(new THREE.Mesh(mergeGeometries(banks), lambert));
  scene.add(new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));

  const spots = [];
  for (let i = 0; i < 10; i++) spots.push([70, 200 - i * 18]); // slalom
  for (let i = 0; i < 20; i++) { // doughnut ring, 12 m radius
    const a = (i / 20) * Math.PI * 2; spots.push([-70 + Math.cos(a) * 12, 160 + Math.sin(a) * 12]);
  }
  const cone = mergeGeometries([
    paint(new THREE.ConeGeometry(0.28, 0.8, 8).toNonIndexed().translate(0, 0.42, 0), 0xff6a3a),
    box(0.6, 0.06, 0.6, 0, 0.03, 0, 0xff6a3a).toNonIndexed(),
  ]);
  const cones = new THREE.InstancedMesh(cone, lambert, spots.length);
  spots.forEach(([x, z], i) => cones.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z)));
  scene.add(cones);

  // Falling snow: a box of points that wraps around the camera, moved on the GPU.
  const N = 1400; const pos = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) pos[i] = r() * 60;
  const snowGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: `uniform float t, px; uniform vec3 eye;
      void main(){
        vec3 p = position + vec3(sin(t*.7 + position.y)*.6, -t*2.2, t*.5);
        p = mod(p - eye + 30.0, 60.0) - 30.0 + eye;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(px * 60.0 / -mv.z, 1.0, 8.0 * px);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'void main(){ gl_FragColor = vec4(1.0, .95, 1.0, .75); }',
  });
  const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; scene.add(snow);

  return {
    scene,
    update(time, camera, car, pixelRatio) {
      sky.position.copy(camera.position);
      snowMat.uniforms.t.value = time; snowMat.uniforms.eye.value.copy(camera.position); snowMat.uniforms.px.value = pixelRatio;
      sun.target.position.set(car.x, 0, car.z); sun.position.set(car.x - 22, 34, car.z - 26);
    },
  };
}

/** An original low-poly hatchback, nose towards -z, about 4.2 x 1.75 m. */
export function createCarMesh() {
  const body = 0xf1e6df; const dark = 0x1b1730; const red = 0x8d2338;
  // A box whose top is pulled in, for the cabin and the sloped nose.
  const wedge = (w, h, d, x, y, z, color, { side = 0, front = 0, back = 0 }) => {
    const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * side);
        p.setZ(i, p.getZ(i) + (p.getZ(i) < 0 ? front : -back));
      }
    }
    return paint(g.translate(x, y, z), color);
  };
  const shell = mergeGeometries([
    box(1.74, 0.3, 4.2, 0, 0.42, 0, red),
    wedge(1.74, 0.36, 4.2, 0, 0.75, 0, body, { side: 0.06, front: 0.35, back: 0.04 }),
    wedge(1.52, 0.44, 2.2, 0, 1.13, 0.4, dark, { side: 0.16, front: 0.75, back: 0.45 }),
    wedge(1.2, 0.07, 1.05, 0, 1.38, 0.55, body, { side: 0.03 }),
    box(1.6, 0.05, 0.28, 0, 1.0, 1.98, body),
    box(0.5, 0.14, 0.04, 0, 0.5, 2.11, 0xd8d2e8),
  ]);
  const paintwork = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const car = new THREE.Group(); const lean = new THREE.Group(); car.add(lean);
  const main = new THREE.Mesh(shell, paintwork); main.castShadow = true; lean.add(main);

  const tail = new THREE.MeshBasicMaterial({ color: 0xff3a3a });
  lean.add(new THREE.Mesh(mergeGeometries([-0.56, 0.56].map((x) => new THREE.BoxGeometry(0.5, 0.17, 0.05).translate(x, 0.74, 2.1))), tail));
  lean.add(new THREE.Mesh(mergeGeometries([-0.58, 0.58].map((x) => new THREE.BoxGeometry(0.38, 0.12, 0.05).translate(x, 0.66, -2.1))),
    new THREE.MeshBasicMaterial({ color: 0xffe6b0 })));

  const tyre = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 12).rotateZ(Math.PI / 2), dark),
    paint(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 6).rotateZ(Math.PI / 2), 0xb9b0cc),
  ]);
  const wheels = [[-0.8, -1.3], [0.8, -1.3], [-0.8, 1.3], [0.8, 1.3]].map(([x, z]) => {
    const w = new THREE.Mesh(tyre, paintwork); w.position.set(x, 0.31, z); w.rotation.order = 'YXZ'; w.castShadow = true; car.add(w); return w;
  });
  return { group: car, lean, wheels, tail };
}

/** Tyre tracks: one fixed-size strip of quads per rear wheel, oldest overwritten first. */
export function createTracks(scene, max = 3000) {
  const pos = new Float32Array(max * 4 * 3); const shade = new Float32Array(max * 4); const index = new Uint32Array(max * 6);
  for (let i = 0; i < max; i++) index.set([0, 2, 1, 1, 2, 3].map((k) => k + i * 4), i * 6);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const sa = new THREE.BufferAttribute(shade, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa).setAttribute('shade', sa).setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute float shade; varying float s; void main(){ s = shade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float s; void main(){ gl_FragColor = vec4(.17, .12, .33, s); }',
  }));
  mesh.frustumCulled = false; scene.add(mesh);
  const last = [null, null]; let next = 0;
  return {
    /** wheel 0 or 1; (rx, rz) is the unit vector across the tyre's path. */
    add(wheel, x, z, rx, rz, dark) {
      const now = { x, z, rx, rz, dark }; const a = last[wheel];
      if (a) {
        const d = Math.hypot(x - a.x, z - a.z);
        if (d < 0.3) return;
        if (d < 4) {
          let i = next * 4;
          for (const q of [a, now]) for (const side of [-0.12, 0.12]) {
            pos.set([q.x + q.rx * side, 0.025, q.z + q.rz * side], i * 3); shade[i] = q.dark; i++;
          }
          pa.addUpdateRange(next * 12, 12); sa.addUpdateRange(next * 4, 4);
          pa.needsUpdate = sa.needsUpdate = true; next = (next + 1) % max;
        }
      }
      last[wheel] = now;
    },
    lift() { last[0] = last[1] = null; },
  };
}

/** Snow thrown up by the tyres. */
export function createSpray(scene, max = 500) {
  const pos = new Float32Array(max * 3); const life = new Float32Array(max); const vel = new Float32Array(max * 3); const size = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  const attrs = [['position', pos, 3], ['life', life, 1], ['size', size, 1]].map(([n, a, k]) => {
    const b = new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, b); return b;
  });
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
    vertexShader: `attribute float life, size; varying float a; uniform float h;
      void main(){ a = life; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = life > 0.0 ? h * size * (1.6 - life) / -mv.z : 0.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.0;
      gl_FragColor = vec4(.93, .85, .98, smoothstep(1.0, .2, d) * a * .38); }`,
  });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; scene.add(points);
  let next = 0;
  return {
    mat,
    emit(x, z, vx, vz, big) {
      const i = next; next = (next + 1) % max; const j = () => Math.random() - 0.5;
      pos.set([x + j() * 0.4, 0.2, z + j() * 0.4], i * 3); vel.set([vx + j() * 2, 0.8 + Math.random() * 1.6, vz + j() * 2], i * 3);
      life[i] = 1; size[i] = big * (0.7 + Math.random() * 0.6);
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        if (life[i] <= 0) continue;
        life[i] = Math.max(0, life[i] - dt * 1.3);
        const drag = Math.exp(-dt * 2.5); vel[i * 3] *= drag; vel[i * 3 + 2] *= drag;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
      }
      attrs.forEach((a) => { a.needsUpdate = true; });
    },
  };
}
