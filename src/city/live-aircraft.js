// Estimated tracks and optional authorized snapshots. See docs/aircraft.md.
import * as THREE from 'three';
import { C, Shape, TAU } from './shape.js';

const LIMIT = 24, MAX_AGE = 45000;
const simulation = 'YUL · simulated routes (estimates)';

// Local tangent approximation at the map origin. Game zero is 7 m above sea level.
function track(id, lat, lon, altitude, heading, speed, climb) {
  const angle = heading * TAU / 360;
  return { id, x: (lon + 73.57125) * 78150, y: altitude - 7, z: (45.50125 - lat) * 111130,
    angle, vx: speed * Math.sin(angle), vz: -speed * Math.cos(angle), climb };
}

// Each leg loops independently. Approach ends before the runway, departure starts airborne.
const legs = [
  [track('yul-24r', 45.486, -73.744, 45, 224, 76, -4), -245, -28, 106],
  [track('yul-24l', 45.458, -73.747, 45, 224, 99, 8), 18, 205, 63],
  [track('downwind', 45.509, -73.584, 1320, 44, 113, 0), -185, 160, 208],
  [track('river', 45.492, -73.54, 2080, 262, 146, 2), -123, 260, 150],
  [track('north', 45.588, -73.666, 2650, 115, 165, 0), -200, 130, 192],
];

export function aircraftSnapshot(data, now) {
  if (!data || !Number.isSafeInteger(data.updatedAt) || data.updatedAt > now || now - data.updatedAt > MAX_AGE ||
      !Array.isArray(data.aircraft) || data.aircraft.length > LIMIT) return null;
  const tracks = new Map();
  for (const row of data.aircraft) {
    if (!row) return null;
    const { id, lat, lon, altitude, heading, speed, climb = 0 } = row;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,48}$/.test(id) || tracks.has(id) ||
        ![lat, lon, altitude, heading, speed, climb].every(Number.isFinite) ||
        lat < 45.2 || lat > 45.9 || lon < -74.2 || lon > -73.2 || altitude < 150 || altitude > 13000 ||
        heading < 0 || heading >= 360 || speed < 45 || speed > 320 || Math.abs(climb) > 30) return null;
    tracks.set(id, track(id, lat, lon, altitude, heading, speed, climb));
  }
  return { updatedAt: data.updatedAt, tracks };
}

function airliner() {
  const shape = new Shape();
  // Nose points along -Z. Loft octagonal sections for the hull and two turbofans.
  function tube(x, y, sections, colour) {
    let last;
    for (const [z, radius, lift] of sections) {
      const ring = Array.from({ length: 8 }, (_, i) =>
        [x + radius * Math.cos(i * TAU / 8), y + lift + radius * Math.sin(i * TAU / 8), z]);
      if (last) for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        shape.face([last[i], last[j], ring[j], ring[i]], [last[i][0] - x, last[i][1] - y, 0], i < 4 ? colour : C.trim);
      }
      else shape.face(ring, [0, 0, -1], C.pane);
      last = ring;
    }
    shape.face(last, [0, 0, 1], C.dark);
  }
  tube(0, 0, [[-19,.35,-.45],[-16,1.65,0],[-12,2,0],[11,2,0],[19,.5,1]], C.snow);
  for (const s of [-1, 1]) {
    shape.prism([[0,-4],[18*s,5],[18*s,7],[0,3]], -.85, -.35, C.tin);
    shape.prism([[0,13],[7*s,17],[7*s,18.5],[0,16]], .55, .95, C.white);
    tube(6*s, -1.65, [[-4,1,0],[-3,1.18,0],[.5,.86,0]], C.white);
    shape.box(18*s-.55,18*s+.55,-1,.45,5,6.5,s < 0 ? 0xff4848 : 0x50ffc5, C.bulb);
  }
  shape.face([[0,1,10],[0,7.5,16],[0,7.5,18],[0,1,18]], [1,0,0], C.copper);
  return shape.build();
}

export function createLiveAircraft({ scene, camera, city, report = () => {}, scale = 1, endpoint, source, now = Date.now, request = globalThis.fetch }) {
  const mesh = new THREE.InstancedMesh(airliner(), new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, fog: false,
  }), LIMIT);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.visible = false;
  const plane = new THREE.Object3D();
  let snapshot, controller, disposed = false, next = 0;
  const configured = typeof source === 'string' && source.trim() && typeof endpoint === 'string' && /^\/[\w/-]+(\.json)?$/.test(endpoint) && !endpoint.startsWith('//');

  const observer = new THREE.Vector3();
  let time = 0, reported;
  function notify() {
    const state = !mesh.visible ? 'off' : snapshot ? 'live' : 'simulated';
    const updatedAt = snapshot?.updatedAt ?? null;
    if (reported === (updatedAt ?? state)) return;
    reported = updatedAt ?? state;
    const message = state === 'off' ? 'Aircraft off' : snapshot ? 'Live · ' + source + ' · estimated positions' : simulation;
    const fr = state === 'off' ? 'Avions désactivés' : snapshot ? 'En direct · ' + source + ' · positions estimées' : 'YUL · vols simulés (estimations)';
    report({ state, message, fr, updatedAt });
  }

  function setEnabled(enabled) {
    if (disposed || mesh.visible === enabled) return;
    mesh.visible = enabled;
    if (enabled) scene.add(mesh);
    else {
      scene.remove(mesh);
      controller?.abort();
      snapshot = null;
      mesh.count = next = 0;
    }
    notify();
  }

  async function refresh() {
    controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await request(endpoint, { signal: controller.signal, mode: 'same-origin', redirect: 'error', credentials: 'omit', cache: 'no-store' });
      const result = response.ok && aircraftSnapshot(await response.json(), now());
      if (!disposed && !controller.signal.aborted && result && (!snapshot || result.updatedAt >= snapshot.updatedAt)) snapshot = result;
    } catch {
      // Keep a still-fresh snapshot through transient failures.
    } finally {
      clearTimeout(timeout);
      controller = null;
    }
  }

  function draw(t, seconds, eye, fade) {
    const y = t.y + t.climb * seconds;
    if (y < 100) return;
    plane.position.set(t.x + t.vx * seconds, y, t.z + t.vz * seconds).multiplyScalar(scale).sub(eye);
    const distance = plane.position.length() / scale;
    if (distance > 24000 || distance < 40) return;
    // Put distant aircraft inside the far clip along their true sightline.
    // Give the silhouette a minimum angular size at driving resolution.
    const depth = Math.min(distance * scale, 850);
    plane.position.setLength(depth).add(eye);
    plane.scale.setScalar(depth / Math.min(distance, 1150) * fade * Math.min(1, (24000 - distance) / 4000));
    plane.rotation.set(Math.atan2(t.climb, Math.hypot(t.vx, t.vz)), -t.angle, 0, 'YXZ');
    plane.updateMatrix();
    mesh.setMatrixAt(mesh.count++, plane.matrix);
  }

  function update(car, dt) {
    if (!mesh.visible) return;
    time += dt;
    const eye = camera?.position ?? observer.set(car.x, car.elevation ?? city?.street?.(car.x, car.z) ?? 0, car.z);
    const clock = now();
    if (configured && !controller && clock >= next) {
      next = clock + 20000;
      refresh();
    }
    if (snapshot && (clock < snapshot.updatedAt || clock - snapshot.updatedAt > MAX_AGE)) snapshot = null;
    mesh.count = 0;
    if (snapshot) {
      for (const t of snapshot.tracks.values()) draw(t, (clock - snapshot.updatedAt) / 1000, eye, 1);
    } else {
      for (const [t, start, end, offset] of legs) {
        const seconds = start + (time + offset) % (end - start);
        draw(t, seconds, eye, Math.min(1, (seconds - start) / 5, (end - seconds) / 5));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    notify();
  }

  function dispose() {
    if (disposed) return;
    setEnabled(false);
    disposed = true;
    mesh.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return { setEnabled, update, dispose };
}
