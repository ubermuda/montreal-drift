import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpack, createRouter } from '../src/city/route.js';
import { createSearch } from '../src/city/places.js';
import { churchSites, churchPlaces } from '../src/city/churches.js';
import { mergeChurches } from '../src/city/church-inventory.js';
import { prepare, results } from '../src/city/registry-filters.js';

test('church identities and use evidence survive bilingual Compendium search', () => {
  const data={rows:[],notes:[]};
  mergeChurches(data,[]);
  const index=prepare(data.rows);
  const find=q=>results(index,{category:'Churches',q});
  assert.equal(index.byId.size,403);
  assert.equal(find('églises').length,397);
  assert.equal(find('converted churches').length,4);
  assert.equal(find('anciennes églises').length,5);
  assert.equal(find('active churches').length,4);
  assert.equal(find('Christ Church')[0].id,'church:way:20167895');
  assert.equal(find('Erskine American')[0],find('Salle Bourgie')[0]);
  for (const site of churchSites) {
    const row=index.byId.get(site.key);
    assert.ok(row.sources.includes('https://www.openstreetmap.org/'+site.id));
    for (const id of site.also || []) assert.deepEqual(find('church:'+id.replace('/',':')),[row]);
    if (['Active','Converted','Former'].includes(row.churchUse)) assert.ok(site.source || site.active);
    else assert.equal(row.components[0].confidence,'Unknown');
  }
});

test('GPS resolves current and former names, preserves landmark pins and routes offline', () => {
  const gps=unpack(JSON.parse(readFileSync('public/city/gps.json')));
  gps.places.push(['Cathédrale Christ Church','landmark',88,-274]);
  const pins=churchPlaces(gps.places);
  assert.equal(pins.filter(p=>p[4]?.key).length,397);
  assert.equal(pins.filter(p=>/^(Cathédrale Christ Church|Christ Church Anglican Cathedral)$/.test(p[0])).length,1);
  const search=createSearch(gps);
  const find=q=>search(q,184,99);
  for (const q of ['church','churches','église','eglises']) assert.match(find(q)[0].note,/^Church/);
  assert.equal(find('Notre Dame Basilica').length,1);
  assert.equal(find('Mary Queen of the World Cathedral')[0].label,'Cathédrale Marie-Reine-du-Monde');
  assert.equal(find('Erskine American')[0].label,'Pavillon Claire et Marc Bourgie');
  assert.equal(find('églises reconverties').length,4);
  const to=find("Saint Joseph's Oratory")[0];
  assert.equal(to.label,'Oratoire Saint-Joseph du Mont-Royal');
  assert.deepEqual(find('oratoire st joseph')[0],to);
  assert.ok(createRouter(gps)({x:184,z:99,fx:-0.55,fz:0.83,to}));
});
