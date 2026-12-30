// Compendium only. This snapshot is independent of the renderer and network.
import parks from './park-index.json' with { type:'json' };
import { extend, validateComponents } from './compendium.js';

const city = 'Ville de Montréal · CC BY 4.0 · https://donnees.montreal.ca/dataset/grands-parcs-parcs-d-arrondissements-et-espaces-publics';
const supplements = [
  ['park-inventory', 'park:'],
  ['park-amenities', 'amenity:'],
  ['sports-inventory', 'sports:'],
  ['rail-inventory', 'rail:'],
];

export async function loadOutdoorInventory(modules) {
  const notes = [], unavailable = [];
  const batches = await Promise.all(supplements.map(async ([name, prefix]) => {
    const load = modules['./' + name + '.js'];
    if (!load) {
      unavailable.push(prefix);
      return [];
    }
    try {
      const rows = await (await load()).loadOutdoorRows(modules);
      const seen = new Set();
      for (const row of rows) {
        if (!row.id || seen.has(row.id) || !row.name || !row.category || !row.sources.length ||
            !['Site','In game','Research'].includes(row.status) ||
            !['Unknown','Absent','In game'].includes(row.presence) ||
            !['Unknown','Hand-modelled','Procedural','Verified'].includes(row.fidelity) ||
            ![row.x,row.z].every(n => n === null || Number.isFinite(n))) throw Error('Invalid ' + name);
        validateComponents(row);
        seen.add(row.id);
      }
      return rows;
    } catch {
      unavailable.push(prefix);
      notes.push('Could not load ' + name + '. Counts exclude that supplement.');
      return [];
    }
  }));
  return { rows:batches.flat(), notes, unavailable };
}

// Keep legacy detail links and source IDs while counting each site once.
export function mergeOutdoorRows(leads, models, inventory, areaFor) {
  const sites = new Map([...leads, ...models.values()].map(row => [row.id, row]));
  const added = [], aliases = new Map();
  function add(row) {
    sites.set(row.id, row);
    added.push(row);
  }
  for (const row of models.values()) {
    for (const alias of row.aliases || []) aliases.set(alias,row.id);
  }
  for (const [number,name,area,x,z,type,lead] of parks) {
    const id = 'park:mtl:' + number;
    const legacy = 'lead:' + lead;
    const existing = lead && sites.get(aliases.get(legacy) || legacy);
    const row = existing || { id,name,x,z,area:area || areaFor(x,z),address:'',owner:'',slug:'',query:'',
      status:'Site',presence:'Unknown',fidelity:'Unknown',sources:[],contributors:[],components:[] };
    if (existing) {
      aliases.set(id,row.id);
      (row.aliases ??= []).push(id);
      if (row.x == null) Object.assign(row,{ x,z });
    } else add(row);
    if (!row.slug) row.category = 'Parks';
    row.outdoorTerms = [name,number,type].join(' ');
    const evidence = [city, 'NUM_INDEX ' + number + ' · ' + name + ' · ' + type + ' · docs/landmarks/parks.md'];
    row.sources = [...row.sources, ...evidence];
    if (x != null) row.components = [...row.components, {
      id:'park-location', name:'Estimated map point · ' + type, fidelity:'Unknown',
      confidence:'Estimated', evidence, contributors:[],
    }];
  }
  for (const item of inventory) {
    const target = sites.get(aliases.get(item.id) || item.id);
    if (!target) {
      const area = item.area && item.area !== 'Montréal' ? item.area : areaFor(item.x,item.z) || item.area || '';
      const row = { address:'',owner:'',slug:'',query:'', ...item, area };
      const park = sites.get('lead:L678');
      if (park && row.category === 'Sports' && row.address === park.name) {
        row.relatedSites = [{ id:park.id,name:park.name }];
        park.sportsCount = (park.sportsCount || 0) + 1;
      }
      add(row);
      continue;
    }
    extend(target,item);
    if (item.address && (!target.address || target.address.startsWith('x '))) target.address = item.address;
    if (!target.slug && item.presence === 'In game') {
      target.status = target.owner ? target.status : item.status;
      target.presence = item.presence;
      target.fidelity = item.fidelity;
      if (item.customModel) target.customModel = true;
    }
  }
  // These buildings have their own gallery records and contribution histories.
  const park = sites.get('lead:L678');
  for (const slug of ['theatre-de-verdure','chalet-du-parc-la-fontaine']) {
    const building = models.get(slug);
    if (!park || !building) continue;
    (park.relatedSites ??= []).push({ id:building.id,name:building.name });
    building.relatedSites = [{ id:park.id,name:park.name }];
    building.outdoorTerms = park.name;
  }
  return { added, aliases };
}
