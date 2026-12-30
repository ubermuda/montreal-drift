import { mergeChurches } from '../src/city/church-inventory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { gameState } from '../src/city/registry-filters.js';
import { loadPilots } from '../src/city/compendium.js';
import { assembleRegistry, decodeIndex } from '../src/city/contribution-rows.js';
import { catalog } from '../src/city/catalog.js';
import { transit } from '../src/city/transit/network.js';
import { STOREFRONTS } from '../src/city/brands.js';
import { buildings, readBuilding, readMap, footprints, openTile } from '../tools/buildings.mjs';
import { exactSite } from '../tools/registry-starter.mjs';
import { signature, exterior } from '../tools/registry-footprints.mjs';

const map = readMap();
const index = decodeIndex(gunzipSync(readFileSync('src/city/footprints.bin')).toString());
const entries = catalog(map.landmarks,[...transit,...buildings().map(slug=>({slug,info:readBuilding(slug)}))]);
const read = file => readFileSync('docs/landmarks/'+file+'.tsv','utf8');
const shops = JSON.parse(readFileSync('public/city/stores.json'));
const inventory = [];
if (existsSync('src/city/store-inventory.js')) inventory.push(...await (await import('../src/city/store-inventory.js')).loadStores());
if (existsSync('src/city/bixi-inventory.js')) inventory.push(...await (await import('../src/city/bixi-inventory.js')).loadBixi({ live:false }));
const cycles = await (await import('../src/city/cycle-network.js')).loadCycleNetwork();
const cyclePresence = existsSync('src/city/cycle-presence.js') ?
  (await import('../src/city/cycle-presence.js')).cyclePresence : undefined;
const pilot = await loadPilots({
  './pilot-furniture.js':()=>import('../src/city/pilot-furniture.js'),
  './pilot-plexes.js':()=>import('../src/city/pilot-plexes.js'),
  './pilot-signs.js':()=>import('../src/city/pilot-signs.js'),
});
const input = { pilot:pilot.rows,entries,map,index,inventory,cycles,cyclePresence,stores:STOREFRONTS,
  bridges:JSON.parse(readFileSync('src/city/bridges.json')),buildings:read('buildings'),outdoors:read('outdoors'),claims:read('claims') };

test('the committed offline index covers this manifest and GPS file', () => {
  const {counts,source,coverage} = index.header;
  const sha = createHash('sha256').update(readFileSync('public/city/map.json')).update(readFileSync('public/city/gps.json')).digest('hex');
  assert.equal(sha,source);
  assert.equal(counts.tiles,map.tiles.length);
  assert.equal(counts.rings,counts.courtyards+counts.noBlock+counts.landmarks+counts.duplicates+counts.sites);
  assert.equal(counts.rings,327108);
  assert.equal(counts.courtyards,343);
  assert.ok(Object.keys(coverage).length);
});

test('fresh clone covers all live previews, claims and stores without counting each wall', () => {
  const {rows,notes} = assembleRegistry(input);
  assert.ok(notes.length && notes.every(n=>typeof n==='string'));
  const ids = new Set();
  const statuses = new Set(['Ready','Research','Claimed','Site','In game','Preview only']);
  const strings = ['id','name','category','status','area','address','query','slug','owner'];
  const point = n => n===null || Number.isFinite(n);
  for (const row of rows) {
    if (!row.name || !row.id || ids.has(row.id) || !statuses.has(row.status) ||
        !strings.every(k=>typeof row[k]==='string') || !point(row.x) || !point(row.z) ||
        (row.status==='Ready' && !row.query) || (row.status==='Claimed' && !row.owner)) assert.fail(JSON.stringify(row));
    ids.add(row.id);
  }
  const byId = id => rows.find(row => row.id===id);
  assert.deepEqual(pilot.notes,[]);
  assert.equal(byId('model:triplex-berri').pilot,'MTL-51');
  assert.equal(rows.filter(r=>r.pilot).length,pilot.rows.length);
  for (const item of pilot.rows.filter(r=>r.targetId)) {
    assert.ok(!ids.has(item.id));
    assert.ok(byId(item.targetId).components.some(c=>c.id==='approach'));
  }
  assert.equal(rows.filter(r=>r.id.startsWith('bixi:')).length,inventory.filter(r=>r.id.startsWith('bixi:')).length);
  for (const prefix of ['sign:', 'furniture:']) {
    const group = rows.filter(r=>r.id.startsWith(prefix));
    const placed = group.find(r=>r.presence==='In game');
    assert.ok(placed.contributors.some(c=>c.role.includes('placement code')));
    assert.ok(placed.components.some(c=>c.confidence==='Estimated' && c.contributors.length));
    assert.ok(group.some(r=>r.presence==='Absent' && !r.contributors.length));
  }
  const panet = rows.filter(r=>r.components.some(c=>c.name.startsWith('Rue Panet ·')));
  assert.equal(panet.length,29);
  for (const r of panet) {
    assert.equal(gameState(r),'Modelled',r.id);
    assert.ok(r.id.startsWith('fp:'));
    assert.equal(r.status,'In game',r.id);
    assert.equal(r.components.find(c=>c.id==='threshold').confidence,'Estimated');
  }
  const viau = rows.filter(r=>r.components.some(c=>c.name.startsWith('MTL-80 · Îlot Viau')));
  assert.equal(viau.length,43);
  for (const r of viau) {
    assert.equal(gameState(r),'Modelled',r.id);
    assert.ok(r.id.startsWith('fp:'));
    assert.equal(r.status,'In game');
    assert.equal(r.fidelity,'Procedural');
    assert.equal(r.components.find(c=>c.id==='threshold').confidence,'Estimated');
  }
  const cathedral = byId('model:cathedrale-christ-church');
  assert.equal(cathedral.fidelity,'Hand-modelled');
  assert.equal(cathedral.presence,'In game');
  assert.equal(cathedral.contributors[0].name,readBuilding(cathedral.slug).author);
  assert.ok(cathedral.sources.some(s=>s.includes('evoqarchitecture.com')));
  assert.equal(cathedral.components.find(c=>c.id==='spire-height').confidence,'Confirmed');
  assert.equal(cathedral.components.find(c=>c.id==='crossing-height').confidence,'Estimated');
  const preview = rows.find(row => row.status==='Preview only');
  assert.equal(preview.presence,'Preview only');
  assert.equal(preview.fidelity,'Procedural');
  const bath = rows.find(row=>row.name.includes('Bain Schubert'));
  assert.ok(bath.sources.some(s=>s.startsWith('H1121 ')));
  assert.ok(bath.sources.some(s=>s.startsWith('G-589,-1692 ')));
  assert.equal(byId('lead:L2592').presence,'Unknown');
  assert.equal(byId('street:Rue Peel').presence,'In game');
  assert.equal(byId('store:atchoum').fidelity,'Hand-modelled');
  const bikeRows = rows.filter(r=>r.category==='Cycling segments');
  assert.equal(bikeRows.length,new Set(cycles.map(s=>s.sourceId ?? s.id)).size);
  assert.equal(bikeRows.flatMap(r=>r.provenance.partIds).length,cycles.length);
  assert.ok(notes.some(line=>line.includes('REV segments')));
  if (cyclePresence) {
    const represented = new Set(cycles.filter(s=>cyclePresence(s)==='In game').map(s=>s.sourceId ?? s.id));
    assert.equal(bikeRows.filter(r=>r.presence==='In game').length,represented.size);
  } else assert.ok(bikeRows.every(r=>r.presence==='Unknown'));
  const previews = rows.filter(r=>r.slug);
  assert.deepEqual(previews.map(r=>r.slug).sort(),entries.map(e=>e.slug).sort());
  assert.equal(previews.filter(r=>r.status==='Preview only').length,entries.filter(e=>e.info.mode==='isolated').length);
  assert.equal(rows.filter(r=>r.id.startsWith('store:')).length,inventory.filter(r=>r.id.startsWith('store:')).length || shops.length);
  assert.equal(rows.filter(r=>r.category==='Crossings').length,input.bridges.groups.length+1);
  assert.ok(rows.some(r=>r.category==='Streets' && r.name==='Rue Peel'));
  assert.ok(rows.some(r=>r.id==='lead:L2592') && rows.some(r=>r.id==='lead:L2981'));
  assert.equal(rows.filter(r=>r.name.includes('Bain Schubert')).length,1);
  assert.deepEqual(rows.filter(r=>r.id.startsWith('store:') && r.fidelity==='Hand-modelled').map(r=>r.id).sort(),shops.map(s=>'store:'+s.brand).sort());
  assert.ok(rows.find(r=>r.slug==='landmark-radiocanada').name.includes('Maison de Radio-Canada'));
  assert.ok(!ids.has('lead:G1590,-1883'));
  for (const line of input.buildings.split('\n')) {
    const [status,,,,,query] = line.split('\t');
    if (status==='Ready') assert.ok(rows.some(r=>r.query===query),query);
  }
  assert.ok(!ids.has(index.header.links['G843,-294']), 'OASIS shares the Palais des congrès');
  for (const {slug} of entries) for (const id of index.header.coverage[slug] || []) assert.ok(!ids.has(id));
  for (const [id,owner] of read('claims').trim().split(/\r?\n/).slice(1).map(line=>line.split('\t'))) {
    const row = rows.find(r=>r.id===id);
    assert.equal(row.status,'Claimed');
    assert.equal(row.owner,owner);
  }
  const before=rows.length;
  mergeChurches({rows,notes},map.labels);
  const churches=rows.filter(r=>r.category==='Churches');
  assert.equal(churches.length,397);
  assert.equal(rows.length-before,5);
  assert.equal(churches.filter(r=>r.slug).length,4);
  assert.ok(byId('model:landmark-basilica').aliases.includes('church:way:4320792'));
  assert.equal(new Set(churches.flatMap(r=>[r.id,...r.aliases]).filter(id=>id.startsWith('church:'))).size,403);
});

test('an exterior paired with an opposite-wound courtyard survives once', async () => {
  const info = map.tiles.find(t=>t.file==='5_-1.tile');
  const rings = footprints({info,tile:await openTile(info)});
  assert.equal(signature(rings[17]),signature(rings[20]));
  assert.equal(exterior(rings[17]),false);
  assert.equal(exterior(rings[20]),true);
});

test('a footprint query selects exactly its ring or fails closed', async () => {
  const id = assembleRegistry(input).rows.find(r=>r.id.startsWith('fp:0_0:')).id;
  const found = await exactSite(id);
  assert.ok(found.eligible.has(found.index));
  assert.match(execFileSync(process.execPath,['tools/new-building.mjs',id,'--dry'],{encoding:'utf8'}),/corners, .* m high/);
  await assert.rejects(exactSite('fp:0_0:invalid'),/no longer available/);
  await assert.rejects(exactSite('fp:../../etc:bad'),/Unknown footprint/);
  await assert.rejects(exactSite(index.header.coverage['edifice-aldred'][0]),/Already covered/);
});

test('claims survive row reordering and new models retire their own exact footprints', () => {
  const id = 'fp:0_0:test';
  const mini = { ...input, cycles:[], inventory:[], records:[], entries:[],stores:[],buildings:'header',outdoors:'header',
    index:{header:{links:{},coverage:{},labels:[],roads:[],counts:{sites:1,tiles:1}},tiles:['["0_0",["test",5,3,-1,0]]']},
    claims:'ID\tOwner\n'+id+'\tme\n', bridges:{groups:[]} };
  const [row] = assembleRegistry(mini).rows;
  assert.equal(row.status,'Claimed');
  assert.equal(row.owner,'me');
  const offline = {...mini, claims:mini.claims+'bixi:42\tother', records:[{id:'bixi:42',sources:['field survey']}]};
  assert.throws(()=>assembleRegistry(offline),/Unknown contribution ID/);
  assert.equal(assembleRegistry({...offline,unavailable:['bixi:']}).rows[0].owner,'me');
  assert.throws(()=>assembleRegistry({...offline,records:[]}),/Unknown claim/);
  assert.equal(row.presence,'In game');
  assert.equal(row.fidelity,'Procedural');
  assert.deepEqual(row.contributors,[]);
  assert.ok(row.components.every(c=>!c.contributors.length));
  assert.throws(()=>assembleRegistry({...mini,claims:mini.claims+id+'\tother'}),/Invalid claim/);
  const entries = [{slug:'mine',kind:'Buildings',info:{name:'Mine',x:0,z:0,turn:0,footprint:id,outlines:[]}}];
  assert.ok(!assembleRegistry({...mini,entries,claims:'ID\tOwner'}).rows.some(r=>r.id===id));
});
