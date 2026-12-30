// Draws lamps and trees that were hit. Untouched ones are copies inside their tile; a damaged one leaves
// its tile's copies for the few shared here, so damage costs a handful of draws however big the map is.
import * as THREE from 'three';
import { GIVES } from './solid.js';
import { treeSilhouette } from './tree-silhouettes.js';
import { snap, createWrecks, LAMP, LAMP_HEAD } from './models.js';

const MOST = 256; // of each piece; beyond that the oldest ones are cleared away
const UP = new THREE.Vector3(0, 1, 0); const GONE = new THREE.Matrix4().makeScale(0, 0, 0);

/** Copies of one shape, each owned by a lamp or tree. */
function createPool(root, geometry, material) {
  const mesh = new THREE.InstancedMesh(geometry, material, MOST); mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; root.add(mesh);
  const slots = new Map(); const free = []; const write = (i, m) => { mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true; };
  const drop = (p) => { const i = slots.get(p); if (i === undefined) return; slots.delete(p); free.push(i); write(i, GONE); mesh.visible = slots.size > 0; };
  return {
    drop,
    set(p, matrix) {
      if (!slots.has(p)) { if (slots.size === MOST) drop(slots.keys().next().value); slots.set(p, free.pop() ?? mesh.count++); mesh.visible = true; }
      write(slots.get(p), matrix);
    },
  };
}

export function createWreckage(root, material, scale, height) {
  const pools = {}; const shapes = createWrecks(Object.fromEntries(Object.entries(GIVES).map(([type, g]) => [type, g.cut])));
  for (const [type, parts] of Object.entries(shapes)) pools[type] = Object.fromEntries(Object.entries(parts).filter(([, g]) => g).map(([name, g]) => [name, createPool(root, g, material)]));
  // Allocate damaged profiles only on the first hard impact.
  const key = p => p.tree ? p.tree.profile+p.tree.variant : p.type;
  function partsFor(p) {
    const id = key(p);
    if (!pools[id] && p.damage > 0.35) {
      const { profile, variant } = p.tree;
      const worn = treeSilhouette(profile, variant, { snowy:false });
      const [stump, top] = snap(worn, GIVES[p.type].cut, 0.16, 0xc79a86);
      pools[id] = { worn:createPool(root,worn,material), stump:createPool(root,stump,material), top:createPool(root,top,material) };
    }
    return pools[id];
  }
  const at = new THREE.Vector3(); const size = new THREE.Vector3(); const tip = new THREE.Quaternion(); const facing = new THREE.Quaternion(); const axis = new THREE.Vector3();
  const m = new THREE.Matrix4(); const head = new THREE.Vector3();
  /** Standing at (x, y, z), turned about its own trunk, then tilted towards (dx, dz). */
  const pose = (x, y, z, turn, tilt, dx, dz, s, width = s) => m.compose(at.set(x, y, z), tip.setFromAxisAngle(axis.set(dz, 0, -dx), tilt).multiply(facing.setFromAxisAngle(UP, turn)), size.set(width,s,width));

  /** where: the untouched copy, { many, i, x, z } with its tile's middle, and for lamps { halo, glow }. */
  function draw(p, where, alpha, time) {
    const { worn, stump, top } = partsFor(p) ?? {};
    const s = p.size / scale, width = p.tree?.width ?? s; const { many, i, x, z, halo, glow } = where;
    const base = height(p.x / scale, p.z / scale);
    const put = (mesh, matrix) => {
      if (where.matrix) { where.matrix.copy(matrix); return; }
      mesh.setMatrixAt(i, matrix); mesh.instanceMatrix.needsUpdate = true;
    };
    if (p.broken) {
      const g = GIVES[p.type]; const mix = (a, b) => a + (b - a) * alpha; const tilt = mix(p.ptilt, p.tilt); const down = Math.min(1, tilt / p.rest);
      let turn = p.turn;
      if (p.type === LAMP) { // the arm rolls flat instead of digging into the road
        const flat = Math.atan2(p.dirX, p.dirZ) - p.turn; turn += (flat - Math.round(flat / Math.PI) * Math.PI) * down * down;
        put(halo, GONE); put(glow, GONE);
      }
      put(many, GONE); worn?.drop(p);
      stump.set(p, pose(p.x / scale, base, p.z / scale, p.turn, 0, 1, 0, s, width));
      top.set(p, pose(mix(p.pfx, p.fx) / scale, mix(p.previousAltitude, p.altitude) / scale + (g.cut + (g.rests - g.cut) * down) * s, mix(p.pfz, p.fz) / scale, turn, tilt, p.dirX, p.dirZ, s, width));
      return;
    }
    stump?.drop(p); top?.drop(p);
    const lx = p.plx + (p.lx - p.plx) * alpha; const lz = p.plz + (p.lz - p.plz) * alpha; const lean = Math.hypot(lx, lz); const dx = lean ? lx / lean : 1; const dz = lean ? lz / lean : 0;
    if (worn && p.damage > 0.35) { put(many, GONE); worn.set(p, pose(p.x / scale, base, p.z / scale, p.turn, lean, dx, dz, s, width)); return; }
    worn?.drop(p); put(many, pose(p.x / scale - x, base, p.z / scale - z, p.turn, lean, dx, dz, s, width));
    if (p.type !== LAMP) return;
    head.set(LAMP_HEAD.out, LAMP_HEAD.up, 0).applyMatrix4(m);
    // A damaged lamp flickers while it shakes and stays dimmer after.
    const shaking = Math.min(1, Math.hypot(p.sx, p.sz) * 3); const light = (1 - 0.45 * p.damage) * (1 - shaking * 0.8 * (Math.sin(time * 71) * Math.sin(time * 43) > 0 ? 1 : 0));
    put(halo, m.makeScale(5 * light, 5 * light, 5 * light).setPosition(head)); put(glow, m.makeScale(10 * light, 1, 10 * light).setPosition(head.x, base + 0.04, head.z));
  }
  /** Its tile is gone. */
  draw.forget = (p) => { for (const piece of Object.values(pools[key(p)] ?? {})) piece.drop(p); };
  return draw;
}
