import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene, Group, Fog, ShaderLib, Raycaster, Vector3 } from 'three';
import { landmarkContrast } from '../src/city/olympic.js';
import { terrain } from '../src/city/elevation.js';
import { createHorizon, horizonRange } from '../src/city/horizon.js';
import { LANDMARKS, createLandmarks } from '../src/city/landmarks.js';

const { landmarks } = JSON.parse(readFileSync('public/city/map.json'));

test('every landmark in the map has a model of a sensible size and weight', () => {
  const tall = { marche: 50, chapel: 45, basilica: 69, cityhall: 60, cross: 31, clock: 46, villemarie: 190, sunlife: 131, bell: 50, cathedral: 78, windsor: 73, pelletier: 37, theatre: 38, maisonneuve: 37, habitat: 33,
    gauchetiere: 211, rene1250: 227, bourse: 190, cibc: 226, champlain: 138, canadiens1: 168, canadiens2: 169, canadiens3: 169, nationale: 201, victoria: 202, skyla: 203, maestriaA: 185, maestriaB: 203, phillips: 198, manuvie: 119, deloitte: 139, kpmg: 152, mcgill1501: 169, hydro: 118, desjardins: 159, avenue: 185, placedarmes: 133, royale: 119, radiocanada: 107, chum: 106, ring: 30, stadium: 61, olympictower: 169, viau: 20 };
  const box = (x, z) => [[-x, -z], [x, -z], [x, z], [-x, z]]; const later = [{ model: 'maisonneuve', ring: box(13.4, 24.4) }, { model: 'habitat', ring: box(25, 142) }].filter((l) => !landmarks.some((o) => o.model === l.model)); // modelled before the map reaches them
  for (const l of [...landmarks, ...later]) {
    const g = LANDMARKS[l.model](l.ring, l.blocks).build(); g.computeBoundingBox(); const { min, max } = g.boundingBox; const { position, color, glow } = g.attributes;
    assert.ok(position.count / 3 < (l.model === 'habitat' ? 8000 : ['desjardins', 'stadium'].includes(l.model) ? 5500 : 4000), `${l.model}: ${position.count / 3} triangles`);
    if (l.blocks && l.model !== 'viau') assert.ok(g.attributes.wall?.array.every(Number.isFinite), `${l.model} has no facade`);
    for (const a of [position, color, glow]) assert.ok(a.array.every(Number.isFinite), l.model);
    assert.ok(Math.abs(max.y - tall[l.model]) < 2.5 && min.y >= -0.01, `${l.model} is ${max.y} m tall`);
    // Nothing at the height of a car sticks out of the outline that can be hit by more than a step.
    if (l.model === 'clock' || l.model === 'villemarie') continue; const reach = (k, side) => Math[side < 0 ? 'min' : 'max'](...[l.ring, ...(l.blocks ?? []).filter((b) => b[0] < 2).map((b) => b[2])].flat().map((p) => p[k])) * side;
    for (let i = 0; i < position.count; i++) if (position.getY(i) < 2) for (const [v, k] of [[position.getX(i), 0], [position.getZ(i), 1]]) for (const side of [1, -1]) assert.ok(v * side < reach(k, side) + 0.6, `${l.model} sticks out: ${v}`);
  }
});

test('landmark contrast softens beyond street detail without losing the Olympic silhouette', () => {
  for (const streets of [200,480,2000]) {
    assert.equal(landmarkContrast(100, streets), 1);
    assert.equal(landmarkContrast(streets, streets), 1);
    const downtown = landmarkContrast(streets + 1200, streets);
    const stadium = landmarkContrast(6130, streets);
    assert.ok(downtown > .65 && downtown < .9);
    assert.ok(stadium > .53 && stadium < .65);
  }
});

test('Place Ville Marie hands off to a grounded shaft before its tile disappears', () => {
  const site = landmarks.find(l => l.model === 'villemarie');
  const scene = new Scene(), root = new Group();
  scene.add(root);
  scene.fog = new Fog(0x7d4a8e, 50, 480);
  const show = createLandmarks(root, [site], 2, () => 33);
  const tower = root.getObjectByName('villemarie');
  const shaft = tower.getObjectByName('villemarie-shaft');
  const beam = tower.children.find(c => c.material.isShaderMaterial);
  const at = d => show(site.x*2+d, site.z*2, 480, 8, 7000);
  assert.equal(shaft.visible, false, 'gallery keeps its own studio mesh');
  at(80);
  assert.equal(shaft.visible, false, 'mapped tile walls at street level');
  at(360);
  assert.ok(shaft.visible && shaft.material.opacity > 0 && shaft.material.opacity < 1);
  at(480);
  assert.equal(shaft.material.opacity, 1);
  assert.equal(tower.position.y, 33);
  shaft.geometry.computeBoundingBox();
  const box = shaft.geometry.boundingBox;
  assert.ok(box.min.y <= 0 && box.max.y >= 187 && box.max.y < beam.position.y);
  assert.ok(shaft.geometry.attributes.position.count / 3 < 100);
  at(1500);
  assert.ok(shaft.visible && beam.visible && tower.visible);
  assert.equal(beam.rotation.y, -2);
  assert.equal(beam.material.uniforms.intensity.value, landmarkContrast(1500, 480));
  at(6300);
  assert.ok(shaft.visible && !beam.visible, 'beam fades out first');
  at(7000);
  assert.ok(!tower.visible && !beam.visible && !shaft.visible);
  scene.fog.far = 182;
  at(300);
  assert.ok(!tower.visible && !beam.visible, 'dense weather hides the beacon');
});

test('major silhouettes retain façades in haze while smaller landmarks stay local', () => {
  const root = new Group();
  const models = ['olympictower', 'stadium', 'cross', 'gauchetiere', 'ring'];
  const sites = landmarks.filter(l => models.includes(l.model)).map(l => ({...l,x:0,z:0}));
  const show = createLandmarks(root, sites);
  show(3000, 0, 480, 1, 3500);
  for (const name of models) assert.equal(root.getObjectByName(name).visible, name !== 'ring', name);
  const tower = root.getObjectByName('gauchetiere');
  const shader = { ...ShaderLib.lambert, uniforms: {} };
  tower.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /facade\(diffuseColor/);
  assert.match(shader.fragmentShader, /skylineRange/);
  assert.equal(shader.uniforms.skylineRange.value, 3500);
  show(4500, 0, 480, 1, 8000);
  assert.ok(tower.visible);
  assert.equal(shader.uniforms.skylineRange.value, 8000);
  show(8100, 0, 480, 1, 8000);
  assert.ok(root.children.every(mesh => !mesh.visible));
});

const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
test('Bell Centre walls meet the sloping Saint-Antoine pavement without moving the footprint', () => {
  const site = landmarks.find(l => l.model === 'bell');
  const city = new Group(), studio = new Group();
  createLandmarks(city, [site], 1, ground);
  createLandmarks(studio, [site]);
  const bell = city.children[0];
  studio.children[0].geometry.computeBoundingBox();
  assert.equal(studio.children[0].geometry.boundingBox.min.y, 0);
  bell.updateMatrixWorld();
  const ring = site.ring.map(([x,z]) => new Vector3(x,0,z).applyMatrix4(bell.matrixWorld));
  for (const [i,a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const inward = new Vector3(b.z - a.z, 0, a.x - b.x).normalize();
    const steps = Math.ceil(a.distanceTo(b));
    for (let j = 0; j < steps; j++) {
      const p = a.clone().lerp(b, (j + .5) / steps);
      p.y = ground(p.x,p.z) + .12;
      const ray = new Raycaster(p.addScaledVector(inward, -.3), inward, 0, .32);
      const hits = ray.intersectObject(bell);
      assert.ok(hits.some(hit => Math.abs(hit.distance - .3) < .01), 'wall at grade on edge ' + i);
    }
  }
});

test('only the plinth of the Mount Royal cross extends to both terrain meshes', () => {
  const site = landmarks.find(l => l.model === 'cross');
  const city = new Group(), studio = new Group(), hill = new Group();
  createLandmarks(city, [site], 1, ground);
  createLandmarks(studio, [site]);
  createHorizon(hill, new ArrayBuffer(0), ground, 1);
  const cross = city.children[0];
  const points = cross.geometry.attributes.position;
  const original = studio.children[0].geometry.attributes.position;
  assert.equal(points.count, original.count);
  const corners = new Set();
  for (let k = 0; k < points.count; k++) {
    assert.equal(points.getX(k), original.getX(k));
    assert.equal(points.getZ(k), original.getZ(k));
    if (points.getY(k) >= 0) {
      assert.equal(points.getY(k), original.getY(k));
      continue;
    }
    assert.equal(original.getY(k), 0);
    const p = new Vector3().fromBufferAttribute(points, k).applyMatrix4(cross.matrix);
    const key = [p.x, p.z].join(',');
    if (corners.has(key)) continue;
    corners.add(key);
    const ray = new Raycaster(new Vector3(p.x, 400, p.z), new Vector3(0,-1,0));
    const background = ray.intersectObjects(hill.children)[0].point.y;
    assert.ok(p.y < Math.min(ground(p.x,p.z), background));
  }
  assert.equal(corners.size, 8);
});

test('Olympic pair is readable from Camillien-Houde and the cross, subject to live fog', () => {
  const scene = new Scene(), root = new Group();
  scene.add(root);
  scene.fog = new Fog(0x7d4a8e, 50, 480);
  const show = createLandmarks(root, landmarks.filter(l => ['cross','stadium','olympictower','clock'].includes(l.model)), 1, ground);
  for (const [x,z] of [[-1683.09,-1043.42], [-1281,-879]]) {
    show(x,z,480,0,horizonRange(ground(x,z)+3,1,480,480));
    for (const mesh of root.children) {
      assert.ok(mesh.visible);
      const shader = { ...ShaderLib.lambert, uniforms: {} };
      mesh.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.prominent.value, mesh.name !== 'clock');
      assert.ok(mesh.material.depthTest, 'occluded by foreground geometry');
    }
  }
  scene.fog.far = 182;
  show(-1281,-879,480,0,480);
  assert.ok(!root.getObjectByName('olympictower').visible);
  assert.ok(!root.getObjectByName('stadium').visible);
});
