import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { loadPilotRows } from '../src/city/pilot-furniture.js';
import { applyFurniture, loadFurniture } from '../src/city/furniture-tiles.js';
import patches from '../src/city/pilot-furniture-tiles.json' with { type:'json' };
import { createSolids } from '../src/city/solid.js';
import { terrain } from '../src/city/elevation.js';
import { PROP, readTile, UNIT } from '../src/city/format.js';
import winter from '../src/city/bixi.json' with { type:'json' };
import regular from '../src/city/bixi-regular.json' with { type:'json' };

const map = JSON.parse(readFileSync('public/city/map.json'));
const infos = map.tiles.filter(t => patches[t.file.split('/').pop()]);
const rows = await loadPilotRows();
const placed = rows.filter(r => r.presence === 'In game');

test('Saint-Denis inventory separates evidence from estimates and skipped rows', () => {
  assert.equal(rows.length, new Set(rows.map(r => r.id)).size);
  assert.equal(rows.length, 2477);
  assert.equal(placed.length, 1336);
  assert.equal(infos.length, Object.keys(patches).length);
  const positions = new Set(Object.values(patches).flatMap(p => p.add.map(([,x,z]) => x+','+z)));
  assert.equal(positions.size, placed.length);
  for (const row of rows) {
    assert.match(row.id, /^furniture:(tree|hydrant):/);
    assert.equal(row.kind, 'object');
    assert.ok(row.sources[0].startsWith('https://'));
    assert.ok(row.components.every(c => c.evidence.length && c.contributors.length === 0));
    assert.ok(row.x >= -3530 && row.x <= 450 && row.z >= -4280 && row.z <= -1580);
    if (row.presence === 'In game') {
      assert.ok(positions.delete(row.x+','+row.z));
      assert.equal(row.components[1].confidence, 'Estimated');
    } else {
      assert.equal(row.status, 'Site');
      assert.match(row.provenance.placement, /^Unplaced/);
    }
  }
  assert.equal(positions.size, 0);
});

test('unique solids on terrain, clear of each other and both BIXI snapshots', () => {
  const grid = readFileSync('src/city/montreal.bin');
  const land = terrain(new Uint16Array(grid.buffer, grid.byteOffset, grid.length/2));
  const racks = [...winter.stations, ...regular.stations].filter(s=>s.dock);
  for (let i = 0; i < placed.length; i++) {
    const { x, z } = placed[i];
    assert.ok(Number.isFinite(land(x,z)));
    for (let j = 0; j < i; j++) {
      assert.ok((x-placed[j].x)**2 + (z-placed[j].z)**2 >= 3.5**2);
    }
    for (const { dock:[a,b,t,n] } of racks) {
      const dx=x-a, dz=z-b;
      if (Math.abs(dx)+Math.abs(dz) > 50) continue;
      const along = Math.max(0, Math.abs(dx*Math.cos(t)-dz*Math.sin(t)) - (0.45+0.37*n));
      assert.ok(Math.hypot(along,dx*Math.sin(t)+dz*Math.cos(t)) > 3.5);
    }
  }
});

test('matching tiles register exactly one collision per prop and release it on unload', () => {
  const solids = createSolids();
  let tested = 0;
  for (const info of infos) {
    const file = (process.env.PILOT_TILES || 'public/city') + '/' + info.file;
    if (!existsSync(file)) continue;
    const data = readFileSync(file);
    const tile = readTile(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
    const before = tile.props;
    const patch = patches[info.file.split('/').pop()];
    applyFurniture(tile,info,patches);
    assert.equal(tile.props.length,before.length - patch.remove.length + patch.add.length);
    assert.deepEqual(tile.props.filter(p=>p.type===PROP.CAR),before.filter(p=>p.type===PROP.CAR));
    const solid = solids.addTile(tile,info.x,info.z);
    for (const p of tile.props.slice(tile.props.length-patch.add.length)) {
      const post = solid.posts.get(p);
      assert.equal(post.x,info.x+p.x);
      assert.equal(post.z,info.z+p.z);
      assert.equal(post.type,p.type);
    }
    solids.removeTile(solid);
    for (const cell of solid.touched) assert.equal(cell.posts.length,0);
    tested++;
  }
  assert.ok(tested > 0);
  if (process.env.PILOT_TILES) assert.equal(tested, infos.length);
});

test('unrelated tiles, missing data and stale or broken replacements preserve original props', async t => {
  const tile = { props:[{ type:PROP.BARE_TREE, x:1, z:1 }] };
  const original = tile.props;
  const info = { file:'0_0.tile', x:125,z:-125 };
  for (const patch of [null,{}, { add:[],remove:[[1,UNIT,0]] },{ add:[[1,0,0]],remove:[] }]) {
    applyFurniture(tile,info,{ '0_0.tile':patch });
    assert.equal(tile.props,original);
  }
  applyFurniture(tile,info,patches);
  assert.equal(tile.props,original);
  t.mock.method(globalThis,'fetch',async () => { throw Error('offline'); });
  assert.equal(await loadFurniture(),null);
});

test('placements clear the municipal cycle network, including the REV', async () => {
  const { loadCycleNetwork } = await import('../src/city/cycle-network.js');
  const lines = await loadCycleNetwork();
  let checked = 0;
  for (const { id, points, rev } of lines) {
    for (let i = 1; i < points.length; i++) {
      const [x,z] = points[i-1], [u,v] = points[i];
      if (Math.min(x,u) > 500 || Math.max(x,u) < -3600 ||
          Math.max(z,v) < -4400 || Math.min(z,v) > -1500) continue;
      if (rev) checked++;
      const dx = u-x, dz = v-z;
      for (const p of placed) {
        const t = Math.max(0, Math.min(1, ((p.x-x)*dx + (p.z-z)*dz)/(dx*dx+dz*dz || 1)));
        if ((p.x-x-t*dx)**2 + (p.z-z-t*dz)**2 <= 1.85**2) assert.fail(p.id+' near '+id);
      }
    }
  }
  assert.ok(checked > 0);
});
