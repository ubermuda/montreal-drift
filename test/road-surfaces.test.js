import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, MeshBasicMaterial } from 'three';
import { createCycleTracks } from '../src/city/cycle-tracks.js';
import { readTile, UNIT } from '../src/city/format.js';
import { drape } from '../src/city/elevation.js';
import { finishes, roadFinishes, olmstedStrips } from '../src/city/road-surfaces.js';
import { surfaceRows, surfaceNote } from '../src/city/road-surface-rows.js';
import { prepare, results } from '../src/city/registry-filters.js';
import data from '../src/city/road-surfaces.json' with { type:'json' };
import coverage from '../src/city/road-coverage.json' with { type:'json' };

const match = roadFinishes(data.ways,250);
const flat = () => 0;

test('surface snapshot keeps distinct IDs, explicit source tags and audited matches', () => {
  const ids = new Set();
  for (const [id,,surface,width,x,z,,line] of data.ways) {
    assert.ok(Number.isSafeInteger(id) && !ids.has(id));
    ids.add(id);
    assert.ok(Object.hasOwn(finishes,surface));
    assert.ok(width > 0 && Number.isFinite(x) && Number.isFinite(z));
    assert.ok(line.length >= 4 && !(line.length % 2) && line.every(Number.isFinite));
  }
  assert.equal(coverage.ids.length,new Set(coverage.ids).size);
  assert.ok(coverage.ids.every(id=>ids.has(id)));
  assert.equal(coverage.checked,coverage.candidates);
  assert.ok(data.counts.missing > 0 && data.counts.asphalt > 0);
  assert.notEqual(finishes.compacted,finishes.gravel);
  assert.notEqual(finishes.unpaved,finishes.dirt);
  assert.equal(finishes.asphalt,0);
});

test('actual Olmsted faces change material only, preserving height, footprint and street access', () => {
  for (const [file,x,z,finish] of [['-5_3',-1125,-875,1],['-4_4',-875,-1125,2],['-7_0',-1625,-125,0]]) {
    const bytes = readFileSync('public/city/'+file+'.tile');
    const raw = readTile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    const info = {x,z};
    const streets = JSON.stringify(raw.streets);
    const seen = new Set();
    const paint = roadFinishes(data.ways.filter(w=>w[1]==='Chemin Olmsted'),250,seen)(info,raw.streets);
    const before = drape(raw.verts,raw.index,x,z,flat);
    const after = drape(raw.verts,raw.index,x,z,flat,paint);
    assert.equal(after.faces.length,before.faces.length);
    assert.equal(JSON.stringify(raw.streets),streets);
    assert.ok(seen.size);
    const tags = new Set();
    for (let i=0; i<before.faces.length; i++) {
      const a=before.faces[i]*5, b=after.faces[i]*5;
      for (const k of [0,1,2,4]) assert.equal(before.data[a+k],after.data[b+k]);
      if (before.data[a+3]===after.data[b+3]) continue;
      assert.equal(i%3,2);
      assert.equal(before.data[a+3],0);
      tags.add(after.data[b+3]);
    }
    if (finish) assert.ok(tags.has(finish));
    else assert.ok([...seen].some(id=>data.ways.some(w=>w[0]===id && w[2]==='asphalt')));
  }
});

test('only the matching street takes the finish, including across tile boundaries', () => {
  const line = [240,30,260,30];
  const lookup = roadFinishes([[1,'Lane','gravel',6,250,30,'',line]],250);
  const street = ['Lane','service',6,line];
  for (const x of [249,251]) {
    const info = {x,z:30};
    assert.equal(lookup(info,[street])(x,30),finishes.gravel);
    assert.equal(lookup(info,[street])(x,35),0);
    assert.equal(lookup(info,[])(x,30),0);
    assert.equal(lookup(info,[street,['Other','primary',11,[x,0,x,50]]])(x,32),0);
  }
  assert.equal(roadFinishes([],250)({x:125,z:125},[]),undefined);
  const verts = [0,0,0,256, UNIT,0,0,256, 0,0,UNIT,256];
  assert.deepEqual(drape(verts,[0,1,2],0,0,flat,()=>1), drape(verts,[0,1,2],0,0,flat));
});

test('western trail requires both the municipal path ID and compacted centreline', () => {
  const check = match({x:-1875,z:375},[]);
  const strip = {row:{id:'cycle:27525',kind:'path'},e:{x:-1847,z:264,dx:0,dz:1},s:0,t:1};
  const other = {...strip,row:{id:'cycle:26931',kind:'path'}};
  const far = {...strip,e:{...strip.e,x:-1890}};
  assert.deepEqual(olmstedStrips([strip,other,far],check),[strip]);
  assert.deepEqual(olmstedStrips([strip],undefined),[]);
});

test('Compendium separates mapped material from estimated appearance and distinguishes paved from unpaved', () => {
  const rows = surfaceRows(data,()=> 'Montréal');
  const index = prepare(rows);
  const search = q => results(index,{category:'Road surfaces',q});
  assert.equal(search('Olmsted').length,15);
  assert.equal(search('olmsted gravel').length,1);
  assert.equal(search('olmsted dirt').length,9);
  assert.equal(search('olmsted paved').length,5);
  assert.ok(search('paved').every(r=>r.provenance.surface!=='unpaved'));
  const [main] = search('surface:1379115495');
  assert.equal(main.presence,'In game');
  assert.equal(main.provenance.surface,'compacted');
  assert.deepEqual(main.components.map(c=>c.confidence),['Confirmed','Estimated']);
  assert.ok(main.sources.includes('https://www.openstreetmap.org/way/1379115495'));
  assert.ok(search('Olmsted').every(r=>r.presence==='In game'));
  assert.match(surfaceNote(data),/candidate tiles/);
});

test('winter hides bike paint but keeps the trail surface until the tile unloads', () => {
  const row = {id:'cycle:27525',kind:'path',winter:false,points:[[-1847,262],[-1849,269]]};
  const info = {x:-1875,z:375};
  const material = new MeshBasicMaterial();
  const layer = createCycleTracks([row],flat,()=>false,material);
  const group = new Group();
  const tile = { streets:[], index:[], verts:[], props:[], corners:[], ringSizes:[] };
  const geo = layer.add(group,info,tile,match(info,[]),material);
  const [trail,paint] = group.children;
  assert.equal(trail.visible,true);
  assert.equal(paint.visible,false);
  assert.ok(trail.geometry.attributes.tag.array.every(tag=>tag===finishes.compacted));
  layer.setSeason({snowCover:0});
  assert.equal(paint.visible,true);
  let freed = false;
  trail.geometry.addEventListener('dispose',()=>{ freed=true; });
  geo.dispose();
  assert.equal(freed,true);
});
