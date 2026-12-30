import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { culture } from '../src/city/culture.js';
import { mergeCulture } from '../src/city/culture-rows.js';
import { validateComponents } from '../src/city/compendium.js';
import { prepare, results } from '../src/city/registry-filters.js';
import { createSearch } from '../src/city/places.js';
import { unpack } from '../src/city/route.js';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const data = unpack(read('public/city/gps.json'));
const models = culture.filter(s => s.model).map(s => ({ slug:s.model, ...read('buildings/'+s.model+'/building.json') }));
data.places.push(...models.map(m => [m.name,'landmark',m.x,m.z]));
const search = createSearch(data);
const find = q => search(q,0,0);
const rows = models.map(({ slug,name,x,z }) => ({ id:'model:'+slug,slug,name,x,z,address:'',status:'In game',
  owner:'',sources:['model'],components:[],contributors:[],category:'Buildings',presence:'In game',fidelity:'Hand-modelled' }));
const aliases = new Map();
rows.push(...mergeCulture(rows, aliases, () => 'Montréal'));
const registry = prepare(rows);

test('each reviewed public point and museum has an attributed record and only playable sites enter GPS', () => {
  const map = read('public/city/map.json');
  const keys = new Set(map.tiles.map(t=>[Math.floor(t.x/map.tileSize),Math.floor(-t.z/map.tileSize)].join()));
  assert.equal(new Set(culture.map(s => s.id)).size,110);
  assert.equal(registry.summary.categories.get('Public libraries').total,61);
  assert.equal(registry.summary.categories.get('Museums').total,49);
  assert.equal(rows.length,110);
  assert.equal(culture.filter(s => s.entrance).length,8);
  for (const site of culture) {
    const row = registry.byId.get(site.id);
    assert.equal(keys.has([Math.floor(site.x/map.tileSize),Math.floor(-site.z/map.tileSize)].join()),!site.offMap,site.name);
    validateComponents(row);
    const component = row.components.find(c => c.id === 'culture-location');
    assert.equal(component.confidence,site.entrance ? 'Confirmed' : 'Estimated');
    if (site.entrance) assert.ok(row.sources.some(s => s.endsWith('/node/'+site.entrance)));
    if (site.model) assert.equal(row,registry.byId.get('model:'+site.model));
    if (site.category==='Public libraries') {
      assert.ok(row.sources.some(s => s.includes('bibliotheques-du-quebec')));
      assert.doesNotMatch(site.name,/Atwater|McGill|UQAM|Concordia|université/i);
    }
    assert.ok(row.sources.some(s=>s.includes('https://')));
    assert.equal(results(registry,{q:site.id})[0],row);
  }
});

test('GPS and Compendium resolve both languages to the same sites and preserve landmark links', () => {
  for (const q of ['McCord Stewart Museum','Musée McCord','Redpath Museum','Musée Redpath',
    'Pointe Claire Valois library','bibliotheque valois','BAnQ','Grande Bibliothèque','MMFA','MBAM',
    'Museum of Fine Arts','Hélène Charbonneau','Bibliothèque Ahuntsic','Montreal Science Centre','Sanaaq library']) {
    const [first] = find(q);
    assert.ok(first?.id,q);
    assert.equal(registry.byId.get(first.id),results(registry,{q})[0],q);
  }
  assert.deepEqual(find('Pointe Claire Library').filter(r=>r.id).map(r=>r.id).sort(),['library:pointe-claire','library:valois']);
  assert.equal(new Set(find('PHI').filter(r=>r.id?.startsWith('museum:phi-')).map(r=>r.x)).size,3);
  assert.equal(find('Octogone').length,1);
  assert.equal(find('Redpath Museum').length,1);
  assert.match(find('Redpath Museum')[0].note,/mapped entrance/);
  assert.match(find('BAnQ')[0].note,/estimated site/);
  assert.ok(!find('Belleville').some(r=>r.id==='library:1241'));
  for (const q of ["Saint Joseph's Oratory","Oratoire St Joseph"]) {
    assert.match(find(q)[0].note,/^Church/);
    assert.match(find('Museum '+q)[0].note,/^Museum/);
  }
  assert.equal(aliases.size,9);
});

test('every active site can be found by name and preserves the reviewed location', () => {
  for (const site of culture.filter(s=>!s.closed && !s.offMap)) {
    for (const q of [site.name,site.english].filter(Boolean)) {
      const [hit] = search(q,site.x,site.z);
      assert.equal(hit?.id,site.id,q);
      assert.deepEqual([hit.x,hit.z,hit.street],[site.x,site.z,-1]);
    }
  }
});

test('reviewed GPS and city leads coalesce without reassigning nearby models or relocated sites', () => {
  const lead = (id,source,x,z) => ({ id,name:'Previous name',status:'Research',x,z,sources:[source+' · source'],components:[] });
  const footprint = lead('fp:branch','G-7127,-5815',-7127,-5815);
  const prior = lead('lead:L65','L65',null,null);
  const chapel = { ...lead('model:landmark-chapel','L2182',1596,-944),slug:'landmark-chapel',category:'Landmarks' };
  const oldMac = lead('fp:old','G345,-733',345,-733);
  const sample = [prior,footprint,chapel,oldMac], links = new Map();
  const newSites = mergeCulture(sample,links,()=> 'Montréal');
  assert.ok(!sample.includes(prior));
  assert.equal(links.get(prior.id),footprint.id);
  assert.equal(links.get('library:65'),footprint.id);
  assert.equal(chapel.category,'Landmarks');
  assert.ok(newSites.some(s=>s.relatedSites?.[0].id===chapel.id));
  assert.equal(oldMac.name,'Previous name');
  assert.ok(newSites.some(s=>s.name.includes('(MAC)') && s.x===182));
});
