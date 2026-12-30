// Draws the traffic: a handful of draw calls however many cars there are. Also lights the traffic lights' lenses.
// Our own low-poly models, facing +x like everything in models.js. White parts take each car's own colour.
import { align } from './elevation.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, box, propMaterial, PAINTS } from './models.js';
import { haloMaterial, ROAD_GLOW, SEE } from './glow.js';
import { taxiTrim, streetPlow, garbageTruck, sidewalkTractor } from './fleet-models.js';
import { createBeacons, fleetModels } from './emergency-models.js';
import { civilianModels } from './civilian-models.js';
import { bus } from './bus.js';
import { KINDS } from './traffic.js';

const MOST = 80; // cars drawn at once
const LENSES = 700; const LIT_WITHIN = 320; // metres
const WHITE = 0xffffff; const DARK = 0x16132c; const GLASS = 0x232a55; const SNOW = 0xece8ff; const TRIM = 0x2a2350;

/** A box whose top is pulled in: front, back and sides separately. */
function wedge(w, h, d, x, y, color, { front = 0, back = 0, side = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * side); p.setX(i, p.getX(i) - (p.getX(i) > 0 ? front : -back)); }
  return paint(g.translate(x, y, 0), color);
}
const wheels = (x, z, r) => [-x, x].flatMap((a) => [-z, z].map((b) => paint(new THREE.CylinderGeometry(r, r, 0.24, 8).rotateX(Math.PI / 2).translate(a, r, b), DARK)));

const sedan = (body = WHITE) => [
  box(4.24, 0.22, 1.7, 0, 0.38, 0, TRIM), wedge(4.3, 0.44, 1.76, 0, 0.7, body, { front: 0.12, back: 0.05, side: 0.05 }),
  wedge(2.5, 0.46, 1.56, -0.22, 1.14, GLASS, { front: 0.72, back: 0.5, side: 0.15 }), wedge(1.35, 0.1, 1.28, -0.32, 1.41, body, { front: 0.08, back: 0.08, side: 0.05 }),
  wedge(1, 0.07, 1, -0.4, 1.48, SNOW, { front: 0.1, back: 0.1, side: 0.1 }), ...wheels(1.35, 0.78, 0.32),
];
const suv = () => [
  box(4.5, 0.26, 1.82, 0, 0.44, 0, TRIM), wedge(4.6, 0.56, 1.88, 0, 0.84, WHITE, { front: 0.1, back: 0.04, side: 0.05 }),
  wedge(3.1, 0.52, 1.68, -0.55, 1.37, GLASS, { front: 0.62, back: 0.22, side: 0.12 }), wedge(2.3, 0.12, 1.44, -0.72, 1.67, WHITE, { front: 0.1, back: 0.06, side: 0.05 }),
  wedge(1.7, 0.09, 1.2, -0.75, 1.76, SNOW, { front: 0.15, back: 0.15, side: 0.12 }), ...wheels(1.45, 0.84, 0.37),
];
const van = () => [
  box(5.4, 0.26, 1.94, 0, 0.45, 0, TRIM), wedge(3.7, 1.75, 2, -0.9, 1.42, WHITE, { back: 0.05, side: 0.08 }), // the load
  wedge(1.85, 0.62, 1.96, 1.82, 0.87, WHITE, { front: 0.16, side: 0.06 }), wedge(1.5, 0.74, 1.84, 1.62, 1.54, GLASS, { front: 0.8, side: 0.14 }),
  box(2.3, 0.22, 2.02, -0.95, 1.2, 0, 0xd8743c), wedge(3.3, 0.12, 1.6, -0.9, 2.34, SNOW, { front: 0.2, back: 0.2, side: 0.2 }), ...wheels(1.75, 0.9, 0.38),
];
const taxi = () => [...sedan(0xffbc2d), ...taxiTrim()];
// Lamps are [height, distance from centre]. Fixed liveries use white instance tint.
const MODELS = {
  ...fleetModels,
  ...civilianModels,
  car: { make: sedan, lamps: [0.78, 0.62], paints: PAINTS },
  taxi: { make: taxi, lamps: [0.78, 0.62] },
  suv: { make: suv, lamps: [0.95, 0.7], paints: PAINTS },
  van: { make: van, lamps: [0.95, 0.82], paints: PAINTS },
  bus: { make: bus, lamps: [0.8, 0.96] },
  // Headlights sit on the cab behind the blade. Beacon offsets are along the nose and up.
  plow: { make: streetPlow, lamps: [1.32, 0.84], front: 2.18, beacon: [1.21, 2.97] },
  garbage: { make: garbageTruck, lamps: [1.06, 0.87], beacon: [2.89, 2.97] },
  tractor: { make: sidewalkTractor, lamps: [0.94, 0.29], front: 0.52, beacon: [-0.12, 2.21] },
};

/** Light lying on the snow, one quad per copy. */
const beams = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { see: SEE },
  vertexShader: `uniform float see; varying vec2 q; varying vec3 c; void main(){ q = uv * 2.0 - 1.0; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    c = instanceColor * smoothstep(min(260.0, see * .54), 60.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ gl_FragColor = vec4(c * pow(max(0.0, 1.0 - length(q)), 1.7), 1.0); }',
});

function copies(scene, geometry, material, most, coloured = true) {
  const m = new THREE.InstancedMesh(geometry, material, most); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (coloured) { m.setColorAt(0, new THREE.Color()); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  scene.add(m); return m;
}

/** Lifts and rolls a car that is in the air. o already stands where the car is, turned its way about y. */
export function tumble(o, c, alpha, unit = 1) {
  const roll = c.proll + (c.roll - c.proll) * alpha;
  const turn = o.rotation.y, mid = 0.7;
  // Interpolate absolute height across a drop, even when switching decks.
  const start = c.pfloor + c.py, end = c.floor + c.y;
  o.position.y = (start + (end-start)*alpha)*unit + mid * (1 - Math.cos(roll));
  o.rotation.set(roll, turn, Math.atan(c.grade), 'YXZ');
  o.position.x -= mid * Math.sin(roll) * Math.sin(turn);
  o.position.z -= mid * Math.sin(roll) * Math.cos(turn);
}

export function drawTraffic(scene, traffic, city, scale = 1, params = {}) {
  const material = propMaterial(); const bodies = KINDS.map(({ name }) => { const m = copies(scene, mergeGeometries(MODELS[name].make()), material, MOST); m.castShadow = true; return m; });
  // Only nearby live headsigns need unique geometry. Release them on
  // vehicle / trip changes and return to the shared fleet mesh offline.
  const buses = new Map();
  function liveBody({ id, route, destination }) {
    let entry = buses.get(id);
    if (!entry) {
      const mesh = copies(scene, mergeGeometries(bus({ route, destination })), material, 1);
      mesh.castShadow = true;
      entry = { mesh, route, destination };
      buses.set(id, entry);
    }
    return entry.mesh;
  }
  const lamp = new THREE.BoxGeometry(0.06, 0.16, 0.36); const lamps = copies(scene, lamp, new THREE.MeshBasicMaterial(), MOST * 4 + 4);
  const halos = copies(scene, new THREE.PlaneGeometry(2, 2), haloMaterial({ value: 1 }), MOST * 5 + 4); halos.renderOrder = 2;
  const beacons = createBeacons(lamps, halos);
  const ground = copies(scene, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), beams(), MOST * 2); ground.renderOrder = 1;
  const glass = copies(scene, new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial(), LENSES);
  const shine = copies(scene, new THREE.PlaneGeometry(2, 2), haloMaterial({ value: 1 }), LENSES); shine.renderOrder = 2;

  const o = new THREE.Object3D(); const colour = new THREE.Color(); const spot = new THREE.Matrix4(); const chassis = new THREE.Matrix4(); let due = 0;
  const raw = (hex, k = 1) => colour.setHex(hex, THREE.LinearSRGBColorSpace).multiplyScalar(k); // the glow shaders write their colour as it is
  const add = (mesh, c) => { mesh.setMatrixAt(mesh.count, o.matrix); mesh.setColorAt(mesh.count++, c); };
  const done = (mesh) => { mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; };
  const glow = (mesh, x, y, z, size, c) => { mesh.setMatrixAt(mesh.count, spot.makeScale(size, size, size).setPosition(x, y, z)); mesh.setColorAt(mesh.count++, c); };

  /** The lit lens of every traffic light nearby: square reds at both ends, a diamond amber, a round green. */
  function lights(x, z) {
    glass.count = shine.count = 0;
    for (const s of city.signals) {
      if (s.post?.broken || glass.count > LENSES - 3 || Math.hypot(s.x - x, s.z - z) > LIT_WITHIN) continue;
      if (!s.at) s.at = traffic.lightFor(s.x, s.z, -s.turn); // its street may still be on its way
      const now = s.at ? traffic.light(s.at.junction, s.at.axis) : 'green'; const cos = Math.cos(s.turn); const sin = Math.sin(s.turn);
      const lens = (side, size, tilt, hex) => {
        const lx = 0.15 * scale; const lz = side * scale; o.position.set(s.x + lx * cos + lz * sin, city.street(s.x, s.z) + 4.7 * scale, s.z - lx * sin + lz * cos);
        o.rotation.set(tilt, s.turn, 0, 'YXZ'); o.scale.setScalar(size * scale); o.updateMatrix(); add(glass, colour.setHex(hex));
      };
      const halo = (side, hex) => glow(shine, s.x + 0.25 * scale * cos + side * scale * sin, city.street(s.x, s.z) + 4.7 * scale, s.z - 0.25 * scale * sin + side * scale * cos, 1.7, raw(hex, 0.8));
      if (now === 'red') { lens(-0.3, 0.36, 0, 0xff3a3a); lens(-1.7, 0.36, 0, 0xff3a3a); halo(-1, 0xff2a34); } else if (now === 'amber') { lens(-0.76, 0.32, Math.PI / 4, 0xffb43a); halo(-0.76, 0xff9a2a); } else {
        lens(-1.24, 0.3, 0, 0x5affb0); lens(-1.24, 0.3, Math.PI / 4, 0x5affb0); halo(-1.24, 0x2ae08a);
      }
    }
    done(glass); done(shine);
  }

  /** alpha blends between the last two physics steps. */
  return (alpha, time, x, z) => {
    for (const m of [...bodies, lamps, halos, ground]) m.count = 0;
    for (const [id, { mesh, route, destination }] of buses) {
      if (traffic.cars.some(({ stm }) => stm?.id === id && stm.route === route && stm.destination === destination)) mesh.count = 0;
      else {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
        buses.delete(id);
      }
    }
    let drawn = 0;
    for (const c of [...(traffic.tractors ?? []), ...traffic.cars]) {
      if (drawn++ >= MOST) break;
      const height = city.bridge.height(c.deck);
      const cx = c.px + (c.x - c.px) * alpha; const cz = c.pz + (c.z - c.pz) * alpha; const yaw = c.pyaw + (c.yaw - c.pyaw) * alpha; const turn = yaw + Math.PI / 2;
      const fx = -Math.sin(yaw); const fz = -Math.cos(yaw); const long = KINDS[c.kind].hl; const { lamps: [up, side], paints, front = long, beacon } = MODELS[KINDS[c.kind].name];
      o.scale.setScalar(1); align(o, height, cx, cz, turn); o.position.set(cx, height(cx, cz), cz); const flying = c.y > 0 || c.py > 0; if (flying) tumble(o, c, alpha); o.updateMatrix(); add(c.stm ? liveBody(c.stm) : bodies[c.kind], colour.setHex(paints ? paints[c.paint % paints.length] : WHITE));
      if (beacon && !flying && c.state === 'drive' && (time * 1.7 + (c.id ?? 0) * 0.37) % 1 < 0.36) {
        spot.makeTranslation(beacon[0], beacon[1], 0).premultiply(o.matrix);
        const e = spot.elements;
        glow(halos, e[12], e[13], e[14], 2.5, raw(0xff8d14, 1.2));
      }
      if (c.responding && !flying && c.state === 'drive') beacons(o.matrix, KINDS[c.kind], time, params.emergencyFlashes ?? 1);
      if (flying) continue; // its lamps go dark while it is in the air
      chassis.copy(o.matrix); // Mount all four lenses on the same slope as the body.
      const out = c.state !== 'drive'; const blink = out && (time * 1.4 + c.id * 0.37) % 1 < 0.5; const dead = c.state === 'wreck';
      for (const end of [-1, 1]) for (const s of [-side, side]) {
        const offset = end > 0 ? front : -long;
        o.position.set(offset, up, s).applyMatrix4(chassis); o.updateMatrix(); add(lamps, colour.setHex(out ? (blink ? 0xffb43a : 0x4a2430) : end > 0 ? 0xffe6b0 : c.braking ? 0xff8a70 : 0xe03840));
        if (out && !blink) continue;
        const size = out ? 1.6 : end > 0 ? 1.7 : c.braking ? 1.6 : 1.1;
        glow(halos, o.position.x + fx * 0.1 * end, o.position.y, o.position.z + fz * 0.1 * end, size, out ? raw(0xff9020, 0.9) : end > 0 ? raw(0xffc880, 0.6 * ROAD_GLOW.value) : raw(0xff3038, c.braking ? 1 : 0.6));
      }
      if (dead) continue;
      o.position.set(cx + fx * (long + 4.4), 0.05, cz + fz * (long + 4.4)); o.position.y += height(o.position.x, o.position.z); align(o, height, o.position.x, o.position.z, turn); o.scale.set(6, 1, 3.4); o.updateMatrix(); add(ground, raw(0xc88050, 0.62 * ROAD_GLOW.value));
      o.position.set(cx - fx * (long + 1.3), 0.05, cz - fz * (long + 1.3)); o.position.y += height(o.position.x, o.position.z); align(o, height, o.position.x, o.position.z, turn); o.scale.set(2.4, 1, 1.9); o.updateMatrix(); add(ground, raw(0x8c1430, ROAD_GLOW.value * (c.braking ? 0.95 : 0.5)));
    }
    for (const m of [...bodies, lamps, halos, ground]) done(m);
    for (const { mesh } of buses.values()) done(mesh);
    if (time > due || time < due - 1) { due = time + 0.2; lights(x, z); }
  };
}

// One stationary instance keeps the same paint mask as moving traffic.
// The caller owns the mesh, its lamps and their rendering resources.
export function createTrafficModel(name) {
  const kind = KINDS.find(k => k.name === name);
  if (!kind) throw new RangeError(`Unknown vehicle: ${name}`);
  const { make, paints, lamps: [up, side], front = kind.hl } = MODELS[name];
  const body = new THREE.InstancedMesh(mergeGeometries(make()), propMaterial(), 1);
  body.setColorAt(0, new THREE.Color(paints?.[0] ?? WHITE));
  const lens = new THREE.BoxGeometry(.06, .16, .36);
  for (const [x, color] of [[front, 0xffe6b0], [-kind.hl, 0xe03840]]) {
    const material = new THREE.MeshBasicMaterial({ color });
    for (const z of [-side, side]) {
      const lamp = new THREE.Mesh(lens, material);
      lamp.position.set(x, up, z);
      body.add(lamp);
    }
  }
  return body;
}
