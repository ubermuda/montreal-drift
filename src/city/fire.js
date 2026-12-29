// The car on fire: all four wheels burn, and the rear ones leave flames on the road. The bodywork stays clear, so it is
// still the car. Also the embers before it catches, and the nitro jets. A handful of draws, no real lights and no full-screen pass.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPatch } from './glow.js';

const ramp = (...list) => list.map(([t, hex]) => [t, new THREE.Color(hex)]);
const FIRE = ramp([0, 0xfff3b0], [0.22, 0xffc23c], [0.5, 0xff7a1e], [0.75, 0xd8322a], [1, 0x4a2a5c]);
const EMBER = ramp([0, 0xffe08a], [0.5, 0xff8a2a], [1, 0xc8302a]);

// Where flames leave the car: metres to the right, up and back.
const WHEELS = [[-1.02, 0.35, -1.3], [1.02, 0.35, -1.3], [-1.02, 0.35, 1.35], [1.02, 0.35, 1.35]]; const REAR = [[-0.8, 0.1, 1.5], [0.8, 0.1, 1.5]];
const HOOD = [[-0.6, 1, -1.5], [0.6, 1, -1.5], [0, 1, -1.8], [-0.3, 1, -1], [0.35, 1, -1.1], [-0.9, 0.7, -1.9], [0.9, 0.7, -1.9]];

// [seats, how many a second, size in metres, seconds they live, colours, share of the car's speed they keep, rise m/s]
const FLAMES = [[WHEELS, 190, 0.17, 0.34, FIRE, 0.93, 2.8], [REAR, 70, 0.17, 0.8, FIRE, 0, 1.2]];
const EMBERS = [HOOD, 0, 0.06, 0.6, EMBER, 0.85, 2.2];
const jitter = () => Math.random() - 0.5;

/** Two pointed blue-white jets out of the back. */
function jets(clock, push) {
  const cone = (x) => new THREE.ConeGeometry(0.2, 1, 6, 4, true).translate(0, 0.5, 0).rotateX(Math.PI / 2).translate(x, 0.42, 2.1);
  return new THREE.Mesh(mergeGeometries([cone(-0.5), cone(0.5)]), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time: clock, push },
    vertexShader: `uniform float time, push; varying float far; void main(){ far = position.z - 2.1; vec3 p = position; float side = p.x < 0.0 ? -.5 : .5;
      float pulse = 1.0 + .16 * sin(time * 61.0 + side * 4.0) + .1 * sin(time * 97.0); p.z = 2.1 + far * 2.3 * push * pulse; p.x = side + (p.x - side) * (.6 + .5 * push);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float push; varying float far; void main(){ vec3 c = far < .25 ? vec3(.9, 1.0, 1.0) : far < .6 ? vec3(.25, .7, 1.0) : vec3(.3, .2, .9);
      gl_FragColor = vec4(c * push * (1.0 - far * .6), 1.0); }`,
  }));
}

export function createFire(scene, body, height, max = 170) {
  const clock = { value: 0 }; const push = { value: 0 }; let strength = 0; const due = FLAMES.map(() => 0); let embers = 0;
  const jet = jets(clock, push); jet.visible = false; jet.frustumCulled = false; jet.renderOrder = 2; body.group.add(jet);

  const flame = new THREE.OctahedronGeometry(1, 0).scale(0.8, 1.35, 0.8);
  const mesh = new THREE.InstancedMesh(flame, new THREE.MeshBasicMaterial(), max);
  mesh.setColorAt(0, new THREE.Color()); mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(mesh);
  const cold = createPatch(0x3a90ff, 5, 7, 2); cold.rotation.x = -Math.PI / 2; cold.position.set(0, 0.07, 4); cold.visible = false; body.group.add(cold);
  const list = []; const o = new THREE.Object3D(); const colour = new THREE.Color(); let seat = 0;

  function light([seats, , size, life, tones, keep, rise], x, z, yaw, vx, vz) {
    const [r, up, back] = seats[seat = (seat + 1) % seats.length]; const s = Math.sin(yaw); const c = Math.cos(yaw);
    if (list.length === max) list.shift();
    list.push({ x: x + c * r + s * back + jitter() * 0.25, y: height(x, z) + up, z: z - s * r + c * back + jitter() * 0.25, vx: vx * keep + jitter() * 1.6, vy: rise * (0.6 + Math.random() * 0.9), vz: vz * keep + jitter() * 1.6, age: 0, last: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), turn: Math.random() * 6, tones });
  }
  return {
    /** 0..1, how hard the nitro is pushing, for the camera. */
    get jet() { return push.value; },
    /** level: Heat, 0..1. Embers start to show before the car really burns. (vx, vz) is the car's speed in m/s. */
    update(dt, time, burning, level, x, z, yaw, vx, vz, nitro = false) {
      const ease = (to, rate) => (v) => { const n = v + (to - v) * (1 - Math.exp(-dt * rate)); return Math.abs(n - to) < 0.004 ? to : n; };
      strength = ease(burning ? 1 : 0, burning ? 9 : 4)(strength); push.value = ease(nitro ? 1 : 0, nitro ? 12 : 7)(push.value); clock.value = time % 600;
      // Loose flames keep most of the car's speed, or they would stream straight into the camera.
      const speed = Math.hypot(vx, vz); FLAMES.forEach((kind, i) => {
        due[i] = burning ? due[i] + dt * kind[1] * (kind[5] ? 1 : Math.min(1, speed / 12)) : 0; for (let n = Math.min(10, Math.floor(due[i])); n > 0; n--) light(kind, x, z, yaw, vx, vz); due[i] -= Math.floor(due[i]);
      });
      embers += burning ? 0 : dt * Math.max(0, level - 0.5) * 36; for (; embers >= 1; embers--) light(EMBERS, x, z, yaw, vx, vz);
      for (let i = list.length - 1; i >= 0; i--) if ((list[i].age += dt / list[i].last) >= 1) list.splice(i, 1);
      list.forEach((f, i) => {
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        const T = f.tones; let q = 1; while (q < T.length - 1 && T[q][0] < f.age) q++;
        colour.lerpColors(T[q - 1][1], T[q][1], (f.age - T[q - 1][0]) / (T[q][0] - T[q - 1][0]));
        o.position.set(f.x, f.y, f.z); o.rotation.set(0, f.turn + f.age * 3, 0.25 * Math.sin(f.turn)); o.scale.setScalar(f.size * Math.min(1, 0.5 + f.age * 3) * (1 - f.age ** 3)); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, colour);
      });
      mesh.count = list.length; mesh.visible = list.length > 0; if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      const flicker = 0.86 + 0.08 * Math.sin(time * 23) + 0.06 * Math.sin(time * 37); jet.visible = push.value > 0.02;
      cold.visible = push.value > 0; cold.material.uniforms.power.value = push.value * flicker * 0.7;
      body.heat(strength * flicker * 0.05 + (1 - strength) * Math.max(0, level - 0.5) * 0.35);
    },
    clear() { list.length = 0; strength = push.value = embers = 0; },
  };
}
