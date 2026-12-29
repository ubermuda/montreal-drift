import test from 'node:test';
import assert from 'node:assert/strict';
import { stairRun, stairs } from '../src/city/stairs.js';
import { Shape } from '../src/city/shape.js';

test('stair heights follow the mapped runs, rise over flights and meet the ground again', () => {
  for (const config of stairs) {
    const { bottom:[x,z], top:[a,b], landing, apron, flights } = config;
    const run = stairRun(config);
    const distance = Math.hypot(a-x,b-z);
    const at = d => run.lift(x+(a-x)*d/distance,z+(b-z)*d/distance);
    const height = flights.reduce((sum,n) => sum+n,0)*0.155;
    assert.equal(at(-1),0);
    assert.ok(Math.abs(at(distance)-height)<1e-6);
    assert.ok(Math.abs(at(distance+landing/2)-height)<1e-6);
    assert.equal(at(distance+landing+apron+1),0);
    assert.equal(run.lift(x+200,z-200),0);
    const shape = new Shape();
    run.draw(shape,(u,v) => (u+v)/100);
    assert.ok(shape.p.length > 0 && shape.p.every(Number.isFinite));
  }
});

test('a rotated flight has a level landing and tapered sides', () => {
  const { lift } = stairRun({bottom:[0,0],top:[0,10],width:8,flights:[4,4],gap:2,landing:3,apron:4,rise:0.15});
  assert.equal(lift(0,4),lift(0,6));
  assert.equal(lift(0,5),0.6);
  assert.equal(lift(5,5),0.3);
  assert.equal(lift(6,5),0);
});
