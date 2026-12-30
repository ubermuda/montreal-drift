import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { assembleRegistry } from '../src/city/contribution-rows.js';
import { loadOutdoorInventory } from '../src/city/outdoor-rows.js';
import parks from '../src/city/park-index.json' with { type:'json' };
import { gameState, prepare, results } from '../src/city/registry-filters.js';

const outdoors = readFileSync('docs/landmarks/outdoors.tsv','utf8');
const input = {
  outdoors, buildings:'header', claims:'header', entries:[{slug:'place-des-arts',kind:'Buildings',info:{name:'Place des Arts',x:0,z:0,outlines:[]}}], records:[], stores:[], map:{ labels:[] },
  bridges:{ groups:[] }, index:{ header:{ coverage:{}, roads:[], counts:{ sites:0,tiles:0 } }, tiles:[] },
};
const sources = ['Local survey'];
const field = { id:'sports:osm:way:42',name:'Court',address:'Parc La Fontaine',category:'Sports',status:'In game',presence:'In game',
  fidelity:'Procedural',x:100,z:-2800,sources,contributors:[],components:[] };
const loader = rows => async () => ({loadOutdoorRows:async () => rows});

test('every municipal number and outdoor lead resolves once, even when names repeat', () => {
  const { rows } = assembleRegistry(input);
  const data = prepare(rows);
  const leads = outdoors.trimEnd().split('\n').slice(1).map(line => 'lead:' + line.split('\t')[8].split(';')[0]);
  for (const id of leads) if (id !== 'lead:T2') assert.ok(data.byId.has(id),id);
  assert.ok(parks.length > 800);
  const matched = new Set();
  for (const [number,,,,,,lead] of parks) {
    const id = 'park:mtl:' + number;
    const row = data.byId.get(id);
    assert.equal(row.id,lead ? 'lead:' + lead : id);
    assert.equal(row.presence,'Unknown');
    assert.equal(row.category,'Parks');
    assert.ok(!matched.has(row.id),id);
    matched.add(row.id);
  }
  assert.equal(results(data,{ q:'park:mtl:0061-000' })[0].id,'lead:L678');
  assert.deepEqual(results(data,{ q:'lead:L678' }),results(data,{ q:'park:mtl:0061-000' }));
  assert.equal(data.byId.get('park:mtl:2898-000').area,'Verdun');
  const address = { ...field, id:'fp:1',status:'Ready',name:'4020 Avenue du Parc-La Fontaine' };
  assert.equal(results(prepare([address,...rows]),{q:'Parc La Fontaine'})[0].id,'lead:L678');
  assert.equal(results(data,{ category:'Parks',q:'Parc Félix-Leclerc' }).length,3);
});

test('municipal alias accepts evidence and claims without duplicating the site', () => {
  const id = 'park:mtl:0061-000';
  const { rows } = assembleRegistry({ ...input, claims:'header\n'+id+'\tAlice',records:[{id,sources}] });
  const park = rows.find(r => r.id === 'lead:L678');
  assert.equal(park.owner,'Alice');
  assert.ok(park.sources.includes(sources[0]));
});

test('a failed supplement leaves independent fields, model evidence and the offline index available', async () => {
  const id = 'model:theatre-de-verdure';
  const {rows:outdoorRows,notes} = await loadOutdoorInventory({
    './park-inventory.js':async () => { throw Error(); },
    './sports-inventory.js':loader([field]),
    './park-amenities.js':loader([{ ...field,id }]),
  });
  assert.equal(notes.length,1);
  const entries = [...input.entries,{slug:id.slice(6),kind:'Buildings',info:{name:'Théâtre',x:10,z:-2691,outlines:[]}}];
  const {rows} = assembleRegistry({...input,entries,outdoorRows});
  const theatre = rows.filter(row=>row.id===id);
  assert.equal(theatre.length,1);
  assert.ok(theatre[0].sources.includes(sources[0]));
  assert.equal(theatre[0].name,'Théâtre');
  assert.equal(theatre[0].relatedSites[0].id,'lead:L678');
  assert.equal(rows.find(row=>row.id==='lead:L678').relatedSites[0].id,id);
  assert.equal(rows.find(row=>row.id===field.id).relatedSites[0].id,'lead:L678');
  assert.equal(rows.find(row=>row.id==='lead:L678').sportsCount,1);
  assert.ok(rows.some(row=>row.id==='lead:L678'));
});

test('installed outdoor supplements conform to the worker contract', async () => {
  const modules = {};
  for (const name of ['park-inventory','park-amenities','sports-inventory']) {
    modules['./'+name+'.js'] = () => import('../src/city/'+name+'.js');
  }
  const { rows,notes } = await loadOutdoorInventory(modules);
  assert.deepEqual(notes,[]);
  const entries = [...input.entries];
  for (const slug of ['theatre-de-verdure','chalet-du-parc-la-fontaine']) {
    entries.push({ slug, kind:'Buildings', info:JSON.parse(readFileSync('buildings/'+slug+'/building.json')) });
  }
  const registry = assembleRegistry({ ...input, entries, outdoorRows:rows });
  const data = prepare(registry.rows);
  const park = data.byId.get('lead:L678');
  assert.equal(park.presence,'In game');
  assert.equal(gameState(park),'Modelled');
  assert.equal(park.relatedSites.length,2);
  assert.ok(park.components.some(c => c.id === 'bridges'));
  assert.ok(park.components.some(c => c.id === 'terrain'));
  assert.equal(data.summary.categories.get('Sports').total, rows.filter(r=>r.category==='Sports').length);
  const grounds = results(data,{ q:park.name,category:'Sports' });
  assert.ok(grounds.length >= 20);
  assert.equal(grounds.length,park.sportsCount);
  for (const site of park.relatedSites) {
    const model = data.byId.get(site.id);
    assert.ok(model.components.some(c=>c.id.endsWith(':site')));
    assert.equal(registry.rows.filter(row=>row.id===site.id).length,1);
  }
});
