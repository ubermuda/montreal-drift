import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UNIT } from '../src/city/format.js';
import { hidePlain, findPlain, outside, toWorld, toModel } from '../src/city/plain.js';
import { Drawing, drawBuilding, plainBlock } from '../src/city/kit.js';
import { codeProblems, checkTexture, textures, LIMITS } from '../tools/buildings.mjs';
import starter from '../tools/starter-model.js';

/** Two blocks as make_tiles.py writes them, sharing the wall at x = 10, on some snow. */
function row() {
  const verts = []; const index = []; const point = (x, y, z, kind, seed) => verts.push(x * UNIT, y * UNIT, z * UNIT, (kind << 8) | seed) / 4 - 1;
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  const block = (x0, x1, h, seed) => { const at = [[x0, 0], [x1, 0], [x1, 10], [x0, 10]]; const low = at.map(([x, z]) => point(x, 0, z, 16, seed)); const high = at.map(([x, z]) => point(x, h, z, 16, seed)); quad(...high); for (let i = 0; i < 4; i++) quad(low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]); };
  quad(point(0, 0, 0, 2, 5), point(20, 0, 0, 2, 5), point(20, 0, 10, 2, 5), point(0, 0, 10, 2, 5)); block(0, 10, 8, 5); block(10, 20, 6, 9);
  return { verts: Int16Array.from(verts), index: Uint16Array.from(index) };
}
const left = [[100, 200], [110, 200], [110, 210], [100, 210]]; const ground = 2; const block = 10;

test('the plain block goes, and the ground and the wall of the house next door stay', () => {
  const { verts, index } = row(); const out = hidePlain(verts, index, 100, 200, [[left]]); assert.equal(out.length / 3, ground + block); assert.equal(findPlain(verts, index, 100, 200, [left]).top, 8);
  const seeds = new Set([...out].map((v) => verts[v * 4 + 3])); assert.deepEqual([...seeds].sort((a, b) => a - b), [(2 << 8) | 5, (16 << 8) | 9]);
  assert.equal(hidePlain(verts, index, 900, 200, [[left]]), index, 'a tile without it is left alone');
});

test('a place in the world and in the model are the same place', () => {
  const at = { x: 1200, z: -340, turn: 2.1 }; const [x, z] = toWorld(at, [7, -3]); const [f, r] = toModel(at, [x, z]); assert.ok(Math.abs(f - 7) < 1e-9 && Math.abs(r + 3) < 1e-9);
  assert.ok(outside(left, 105, 205) < 0 && Math.abs(outside(left, 112, 205) - 2) < 1e-9);
});

const info = { height: 9, outlines: [[[5, -8], [5, 8], [-5, 8], [-5, -8]]] };
test('the starter model and the plain block draw on any outline', () => {
  for (const model of [starter, plainBlock]) { const s = drawBuilding(model, info, {}); assert.ok(s.p.length > 0 && s.p.length / 9 < LIMITS.triangles && s.p.every(Number.isFinite)); assert.equal(Math.max(...s.p.filter((_, i) => i % 3 === 1)), 9); }
});

test('textures keep their real size, read left to right from outside, and say so when they do not exist', () => {
  const s = new Drawing({ brick: { layer: 3, metres: 2 } }); s.paper(info.outlines[0], 0, 4, 'brick', { top: null }); const seen = [];
  for (let i = 0; i < s.p.length / 3; i++) { const [u, v, layer] = s.w.slice(i * 4); assert.equal(layer, 3); assert.equal(v, s.p[i * 3 + 1] / 2); if (s.p[i * 3] === 5 && i < 24) seen.push([s.p[i * 3 + 2], u]); }
  const front = seen.sort((a, b) => a[0] - b[0]); assert.ok(front.length); // from the street, +z is on the left of the front
  s.picture(5, 1, 0, 1, 0, 2, 1, 'brick'); const [zs, us] = [s.p.slice(-18).filter((_, i) => i % 3 === 2), s.w.slice(-24).filter((_, i) => i % 4 === 0)]; assert.equal(us[zs.indexOf(1)], 0); assert.equal(us[zs.indexOf(-1)], 1);
  assert.throws(() => s.picture(0, 0, 0, 1, 0, 1, 1, 'gold'), /no texture "gold"/);
});

test('a model that does more than draw is refused', () => {
  assert.deepEqual(codeProblems(readFileSync('tools/starter-model.js', 'utf8')), []); assert.deepEqual(codeProblems("s.picture(0, 0, 0, 1, 0, 1, 1, 'paned-window') // import nothing"), []);
  for (const code of ["import x from 'y'", "fetch('https://x')", 'document.title', 'window.open()', "eval('1')", 's.constructor', 'Math.random()', 'setTimeout(f)', "'\\u0061'"]) assert.equal(codeProblems(code).length, 1, code);
});

test('every texture is ready for the game', () => { for (const t of textures()) assert.deepEqual(checkTexture(t), [], t); });
