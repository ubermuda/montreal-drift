import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStores } from '../src/city/stores.js';
import { STYLES } from '../src/city/storestyles.js';
import { BRANDS } from '../src/city/brands.js';
import { spell } from '../src/city/puffy.js';

const list = JSON.parse(readFileSync('public/city/stores.json'));

test('every store in the list has a look, and letters for its whole name', () => {
  for (const { brand } of list) {
    const look = BRANDS[brand]; assert.ok(look, brand); assert.ok(STYLES[look.style], `${brand}: no style ${look.style}`);
    for (const text of [look.name, look.short]) if (text) assert.equal(spell(text).letters.length, text.replace(/\s/g, '').length, text);
  }
});

test('all six styles are in the street', () => { assert.deepEqual([...new Set(list.map((s) => BRANDS[s.brand].style))].sort(), Object.keys(STYLES).sort()); });

for (const style of Object.keys(STYLES)) test(`${style} on any store: light to draw, and nothing at the height of a car sticks out from the wall`, () => {
  for (const s of list) for (const f of s.faces) {
    const { solid } = buildStores([{ brand: s.brand, faces: [f] }], style); const { position: p, color, glow, motion } = solid.attributes;
    assert.ok(p.count / 3 < 10000, `${s.brand}: ${p.count / 3} triangles`); for (const a of [p, color, glow, motion]) assert.ok(a.array.every(Number.isFinite), s.brand);
    const n = [Math.cos(f.turn), -Math.sin(f.turn)]; const r = [-Math.sin(f.turn), -Math.cos(f.turn)];
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i) - f.x, p.getY(i), p.getZ(i) - f.z]; const out = x * n[0] + z * n[1]; const turns = motion.getZ(i) !== 0;
      assert.ok(out > -0.01 && out < (y < 3 ? 0.4 : 5) && Math.abs(x * r[0] + z * r[1]) < f.width / 2 + 0.7, `${s.brand} sticks out at ${y} m: ${out.toFixed(2)}`);
      assert.ok(y > -0.01 && y < f.top + 1.5, `${s.brand} is ${y} m up a wall of ${f.top}`);
      if (turns) assert.ok(y > 4.5 && Math.hypot(p.getX(i) - motion.getX(i), p.getZ(i) - motion.getY(i)) < 2.6, `${s.brand} turns into the wall`);
    }
  }
});
