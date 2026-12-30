import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CAFE_FRONTAGES as cafes, CAFE_FRONTAGE_IDS as ids } from '../src/city/cafe-frontages.js';
import { loadStores } from '../src/city/store-inventory.js';
import { PROCEDURAL_STOREFRONTS } from '../src/city/procedural-storefronts.js';
import { readTile } from '../src/city/format.js';
import { terrain } from '../src/city/elevation.js';
import { spell } from '../src/city/puffy.js';
import { Blocks, drawTileStore, fitsStorefront, buildTileStores } from '../src/city/stores.js';

const map = JSON.parse(readFileSync('public/city/map.json'));
const custom = JSON.parse(readFileSync('public/city/stores.json')).flatMap(s=>s.faces);
const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const addresses = [
  ['A&W',4501,'Saint-Denis'], ['A&W',3780,'Saint-Laurent'], ['A&W',330,'Sainte-Catherine'],
  ['Second Cup',1551,'Saint-Denis'], ['Second Cup',3801,'Saint-Laurent'], ['Second Cup',5206,'Côte-des-Neiges'],
];

test('six distinct street premises join their real tenants without claiming neighbouring displays', async () => {
  const inventory = new Map((await loadStores()).map(s=>[s.id,s]));
  assert.equal(new Set(ids).size,addresses.length);
  assert.deepEqual(ids,cafes.map(f=>f.id));
  for (const [i,f] of cafes.entries()) {
    const row=inventory.get(f.id), [brand,number,street]=addresses[i];
    assert.equal(row.tenant,brand);
    assert.equal(parseInt(row.address),number);
    assert.ok(row.address.includes(street));
    assert.ok(Math.hypot(row.x-f.x,row.z-f.z)<5,f.id);
    assert.ok(row.sources.some(s=>s.includes('locaux-commerciaux')));
    for (const other of [...custom,...PROCEDURAL_STOREFRONTS,...cafes.slice(0,i)]) {
      assert.notEqual(f.id,other.id);
      assert.ok(Math.hypot(f.x-other.x,f.z-other.z)>(f.width+other.width)/2,f.id);
    }
  }
});

test('only invented lettering reaches the shopfront and every detail stays inside the relief budget', () => {
  for (const f of cafes) {
    assert.equal(f.name,f.style==='grill' ? 'Ah et Woups' : 'Seconde Dose');
    assert.equal(spell(f.name).letters.length,f.name.replaceAll(' ','').length);
    const b = new Blocks();
    drawTileStore(b,f);
    assert.ok(b.p.length>0 && b.p.length/9<=1200);
    assert.ok(b.c.every(Number.isFinite) && b.g.every(g=>g>=0 && g<=1));
    const c=Math.cos(f.turn),s=Math.sin(f.turn);
    for (let i=0;i<b.p.length;i+=3) {
      const x=b.p[i]-f.x, y=b.p[i+1], z=b.p[i+2]-f.z;
      assert.ok(y>=0 && y<=f.top && Math.abs(x*s+z*c)<=f.width/2+.001,f.id);
      assert.ok(x*c-z*s>0 && x*c-z*s<=(y<3 ? .4 : .5),f.id);
    }
  }
});

test('only the exact visible wall is eligible, including the paired Saint-Laurent block', () => {
  let verified=0;
  for (const file of new Set(cafes.map(s=>s.file))) {
    const info=map.tiles.find(t=>t.file===file);
    const path=join(process.env.STOREFRONT_TILE_ROOT || 'public/city',file);
    if (!process.env.STOREFRONT_TILE_ROOT && file.startsWith('outer/') && !existsSync(path)) continue;
    const {verts,index}=readTile(Uint8Array.from(readFileSync(path)).buffer);
    const batch=new Blocks();
    for (const shop of cafes.filter(s=>s.file===file)) {
      const f={...shop,x:shop.x-info.x,z:shop.z-info.z};
      assert.ok(fitsStorefront(verts,index,f),f.id);
      assert.ok(!fitsStorefront(verts,index,{...f,turn:f.turn+Math.PI}));
      drawTileStore(batch,f);
      verified++;
    }
    assert.equal(buildTileStores(info,verts,[],ground),null);
    const geometry=buildTileStores(info,verts,index,ground);
    const p=geometry.attributes.position;
    assert.ok(p.count>=batch.p.length/3);
    for (let i=0;i<p.count;i++) {
      const y=p.getY(i)-ground(info.x+p.getX(i),info.z+p.getZ(i));
      assert.ok(y>=-.001 && y<4.021);
    }
    geometry.dispose();
  }
  assert.ok(verified>=5);
  if (process.env.STOREFRONT_TILE_ROOT) assert.equal(verified,cafes.length);
});
