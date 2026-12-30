import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import visible from '../src/city/hospital-entrances.json' with { type:'json' };
import { loadHospitals } from '../src/city/hospitals.js';
import { mergeHospitals } from '../src/city/hospital-rows.js';
import { businessSearch } from '../src/city/gps-business.js';
import { hospitalSearch, withHospitals } from '../src/city/gps-hospitals.js';
import { prepare, results } from '../src/city/registry-filters.js';
import { unpack, createRouter } from '../src/city/route.js';
import { createSearch } from '../src/city/places.js';

const sites = await loadHospitals();
const data = unpack(JSON.parse(readFileSync('public/city/gps.json')));
const base = createSearch(data), find = hospitalSearch(base,data,sites);
const chum = 'hospital:51236297';

test('Montréal hospital inventory separates installations from co-located facilities', () => {
  assert.equal(sites.length,44);
  assert.equal(new Set(sites.map(s=>s.id)).size,44);
  assert.equal(sites.filter(s=>s.sharedLocation).length,2);
  const access = sites.flatMap(s=>s.access);
  assert.equal(new Set(access.map(a=>a.id)).size,8);
  for (const s of sites) {
    assert.ok(s.name && s.address && s.area && s.estimated && s.sources.some(url=>url.startsWith('https://')));
    if (s.campusId) assert.ok(sites.some(p=>p.id===s.campusId && p!==s));
    for (const a of s.access) assert.ok(s.sources.includes(a.source));
  }
});

test('Compendium preserves CHUM model and historical IDs, evidence and actual entrance coverage', () => {
  const model = {id:'model:landmark-chum',slug:'landmark-chum',name:'CHUM',aliases:['lead:L2444'],
    status:'In game',presence:'In game',sources:[],components:[]};
  const leads = new Map([['lead:L293',{area:'Montréal',sources:[]}]]);
  const aliases = new Map();
  const added = mergeHospitals(sites,leads,new Map([['landmark-chum',model]]),aliases,visible);
  const index = prepare([model,...added]);
  assert.equal(index.byId.get(chum),model);
  assert.equal(index.byId.get('lead:L293').id,'hospital:51223295');
  assert.equal(leads.size,0);
  assert.equal(added.length,43);
  assert.equal(results(index,{q:'Jewish General'}).length,1);
  assert.equal(results(index,{q:'1001 Sanguinet'})[0],model);
  assert.deepEqual(model.components.filter(c=>c.fidelity==='Hand-modelled').map(c=>c.id).sort(),
    ['chum-1000-saint-denis','chum-1001-sanguinet']);
  assert.equal(model.components.find(c=>c.id==='chum-1051-sanguinet').fidelity,'Unknown');
  assert.ok(added.every(s=>s.presence==='Unknown'));
});

test('all indexed sites land on named road projections and CHUM approaches route separately', () => {
  const route = createRouter(data);
  for (const s of sites) {
    const hit = find(s.name,0,0).find(h=>h.id===s.id);
    assert.ok(hit && /estimated/.test(hit.note),s.name);
    assert.ok(Math.hypot(s.x-hit.x,s.z-hit.z)<=500);
  }
  const main = find('CHUM plaza',0,0)[0], bay = find('CHUM urgence',0,0)[0];
  assert.ok(main.id.endsWith('chum-1000-saint-denis'));
  assert.equal(find('1001 Sanguinet',0,0)[0].id,bay.id);
  assert.ok(bay.id.endsWith('chum-1001-sanguinet'));
  assert.ok(Math.hypot(main.x-bay.x,main.z-bay.z)>100);
  for (const to of [main,bay]) assert.ok(route({x:184,z:99,fx:1,fz:0,to}).total>0);
});

test('hospital search preserves ordinary queries and accepts English and French', () => {
  for (const q of ['1455 Peel','Rue Saint-Denis','Verdun','Métro','grocery','Café','']) {
    assert.deepEqual(find(q,0,0)[0],base(q,0,0)[0],q);
  }
  assert.equal(find('Jewish General Hospital',0,0)[0].id,'hospital:51233013');
  assert.equal(find('Montreal Children’s Hospital',0,0)[0].id,'hospital:51223279');
  assert.equal(find('hôpitaux',0,0)[0].id,find('hospital',0,0)[0].id);
  assert.equal(find('CHUM',0,0).filter(r=>r.label==='CHUM').length,0);
});

test('GPS worker composition retains business lookup and packaged hospital results', async () => {
  const search = businessSearch(await withHospitals(base,data),data.places,{});
  assert.equal((await search('CHUM urgence',0,0))[0].id,chum+':chum-1001-sanguinet');
  assert.equal((await search('Montreal General Hospital',0,0))[0].id,'hospital:51248219');
  assert.equal((await search('1455 peel',0,0))[0].label,'1455 Rue Peel');
  assert.ok((await search('supermarket',0,0)).some(hit=>hit.note.includes('Supermarket')));
});
