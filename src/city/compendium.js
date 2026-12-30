// Registry worker only. Reuse read-only defaults across hundreds of thousands
// of map rows. An edit replaces arrays on one row, never the shared contents.
import { transit } from './transit/network.js';

const generatedSites = new Set(transit.map(entry => entry.slug));
const empty = Object.freeze([]);
const handle = name => typeof name === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(name);
// Fallback tenant labels documented in docs/stores.md. Store inventory
// snapshots take precedence. In-game signage stays in the name field.
const tenants = {
  atchoum:'Pharmaprix', moudugenou:'Roots', cafefrette:'Tim Hortons',
  cinesieste:'Cinéma Banque Scotia Montréal', tricottard:'Simons', grosbobo:'Jean Coutu',
  essouffles:'Sports Experts', piedsgauches:'Foot Locker',
};
const osm = '© OpenStreetMap contributors (ODbL) · public/city/LICENSE.md';
const heights = 'Building heights where available: Ville de Montréal (CC BY 4.0), Natural Resources Canada (Open Government Licence – Canada)';
const component = (id, name, fidelity, confidence, evidence, contributors = empty) =>
  ({ id, name, fidelity, confidence, evidence, contributors });

export const footprint = {
  presence: 'In game', fidelity: 'Procedural', sources: [osm, heights], contributors: empty,
  components: [
    component('outline', 'Map outline', 'Procedural', 'Unknown', [osm]),
    component('facade', 'Materials and windows', 'Procedural', 'Estimated',
      ['docs/facades.md · Materials inferred from building age and use. Window patterns are generated.']),
  ],
};

export function modelDetails({ info, slug, landmark, steps }) {
  const generated = generatedSites.has(slug);
  const fidelity = generated ? 'Procedural' : 'Hand-modelled';
  const contributors = handle(info.author) ? [{ name: info.author, role: 'Modelling' }] : empty;
  const origin = landmark ? 'src/city/landmarks.js' : steps ? 'docs/stairs.md' :
    generated ? 'src/city/transit/stations.json' : 'buildings/' + slug + '/building.json';
  const sources = [origin, ...(info.sources || []).filter(Boolean)];
  const components = generated
    ? [component('entrance', 'Station entrance details', fidelity, 'Estimated', sources, contributors)]
    : [component('model', 'Model geometry', fidelity, 'Unknown', sources, contributors)];
  return { presence: info.mode === 'isolated' ? 'Preview only' : 'In game', fidelity, sources, contributors, components };
}

export function leadDetails(ids) {
  const sources = ids.split(';').map(id => {
    const source = /^H\d/.test(id) ? 'Ville de Montréal · Heritage archive (CC BY 4.0)' :
      /^L\d/.test(id) ? 'Ville de Montréal · Lieux d’intérêt (CC BY 4.0)' :
      /^G-?\d/.test(id) ? osm : id === 'T4' ? 'La Grande Roue' :
      /^T[123]$/.test(id) ? 'Tourisme Montréal' : 'Local lead';
    return id + ' · ' + source + ' · docs/landmarks/README.md';
  });
  return { presence:'Unknown', fidelity:'Unknown', sources, contributors:empty, components:empty };
}

export function linkSources(row, item) {
  row.sources = [...new Set([...row.sources, ...item.sources])];
}

export function mapDetails(id) {
  const store = id.startsWith('store:');
  const custom = id === 'bridge:jacques-cartier';
  const fidelity = store || custom ? 'Hand-modelled' : 'Procedural';
  const sources = store ? ['docs/stores.md · ' + id.slice(6), 'public/city/stores.json'] :
    custom ? [osm, ...leadDetails('T2').sources] : [osm];
  const components = store ? [component('front', 'Storefront details', fidelity, 'Estimated', sources)] :
    [component('surface', 'Road surface', fidelity, 'Unknown', sources)];
  return { presence:'In game', fidelity, sources, contributors:empty, components,
    ...(store ? { tenant:tenants[id.slice(6)] || '', modeled:true } : {}) };
}

const fidelities = ['Unknown', 'Procedural', 'Verified', 'Hand-modelled'];
const presences = ['Unknown', 'Absent', 'In game', 'Preview only'];
const text = value => typeof value === 'string' && !!value.trim();
const strings = list => Array.isArray(list) && list.every(text);
const unique = (items, key) => new Set(items.map(key)).size === items.length;
const creditKey = c => JSON.stringify([c.name, c.role]);
const mergeCredits = (previous, added) => [...new Map([...previous, ...added].map(c => [creditKey(c), c])).values()];
function credits(list) {
  return Array.isArray(list) && list.every(c => handle(c?.name) && text(c.role)) && unique(list, creditKey);
}

export function validateComponents(row) {
  if (!credits(row.contributors) || !strings(row.sources) || !Array.isArray(row.components) ||
      !unique(row.components, c => c?.id)) throw Error('Invalid attribution or duplicate component on ' + row.id);
  for (const c of row.components) {
    if (!text(c?.id) || !text(c.name) || !fidelities.includes(c.fidelity) ||
        !['Unknown', 'Estimated', 'Confirmed'].includes(c.confidence) ||
        !strings(c.evidence) || !credits(c.contributors) ||
        (c.confidence !== 'Unknown' && !c.evidence.length) ||
        (c.fidelity === 'Verified' && c.confidence !== 'Confirmed')) {
      throw Error('Invalid component on ' + row.id + ' · ' + c?.id);
    }
  }
}

export function extend(row, record) {
  linkSources(row, record);
  row.contributors = mergeCredits(row.contributors, record.contributors);
  const parts = new Map(row.components.map(c => [c.id, c]));
  for (const c of record.components) {
    const previous = parts.get(c.id);
    parts.set(c.id, previous ? { ...c, contributors:mergeCredits(previous.contributors, c.contributors) } : c);
  }
  row.components = [...parts.values()];
}

// One record per object. Replacing a component keeps earlier attribution.
export function applyContributions(rows, records) {
  const pending = new Map();
  for (const { id, components = [], sources = [], contributors = [], ...other } of records) {
    if (!text(id) || pending.has(id) || Object.keys(other).length ||
        !(components.length || sources.length || contributors.length)) throw Error('Invalid contribution ' + id);
    const record = { id, components, sources, contributors };
    validateComponents(record);
    pending.set(id, record);
  }
  for (const row of rows) {
    if (!pending.size) break;
    const record = pending.get(row.id);
    if (!record) continue;
    extend(row, record);
    pending.delete(row.id);
  }
  if (pending.size) throw Error('Unknown contribution ID ' + pending.keys().next().value);
}

// Credit the public PR for the generator only, never the real-world survey.
function creditGenerator(row, part, role, pr) {
  const source = 'https://github.com/ubermuda/montreal-drift/pull/' + pr;
  const contributors = [{ name:'claude-force-one', role:role + ' · PR #' + pr }];
  extend(row, { contributors, sources:[source], components:[
    { ...part, contributors, evidence:[...part.evidence, source] },
  ] });
}

// Keep inventory metadata even for the eight original shops, but let the
// live catalogue own their signs, wall coordinates and playable status.
export function mergeInventory(rows, shops, inventory, areaFor, frontageIds = []) {
  const frontages = new Set(frontageIds);
  const existing = new Map(shops.map(row => [row.id, row]));
  const seen = new Set();
  for (const item of inventory) {
    if (!/^(store|bixi):.+/.test(item.id) || seen.has(item.id)) throw Error('Invalid inventory ID ' + item.id);
    seen.add(item.id);
    const shop = existing.get(item.id);
    const bixi = item.id.startsWith('bixi:');
    const present = item.status === 'In game';
    const sources = item.sources ?? (text(item.provenance) ? [item.provenance] : [bixi ? 'src/city/bixi-inventory.js' : osm]);
    const row = {
      ...item,
      area: item.area || areaFor(item.x, item.z),
      presence: item.presence ?? (present ? 'In game' : 'Absent'),
      fidelity: item.fidelity ?? (present ? 'Procedural' : 'Unknown'),
      components: item.components ?? (bixi && present ?
        [component('placement', 'Dock placement', 'Procedural', 'Estimated', sources)] : empty),
      contributors: item.contributors ?? empty, sources,
    };
    // Data providers are sources. Keep them out of public handle lists.
    if (bixi) {
      const providers = new Set();
      const separate = list => list.filter(({ name, role }) => {
        if (handle(name)) return true;
        providers.add(name + ' · ' + role);
        return false;
      });
      row.contributors = separate(row.contributors);
      row.components = row.components.map(c => ({ ...c, contributors:separate(c.contributors) }));
      row.sources = [...sources, ...providers];
      const rack = row.components.find(c => c.id === row.id + ':rack');
      if (rack && present) creditGenerator(row, rack, 'BIXI dock generator', 46);
    }
    if (!presences.includes(row.presence) || !fidelities.includes(row.fidelity)) throw Error('Invalid inventory details ' + row.id);
    validateComponents(row);
    if (shop) {
      extend(shop, row);
      Object.assign(shop, { ...row, ...shop, tenant:row.tenant || shop.tenant, area:row.area || shop.area, modeled:true });
    } else {
      // A reviewed bank sign replaces the generic treatment for the same door.
      if (!bixi && frontages.has(row.id) && !row.components.some(c => c.id === 'bank-front')) {
        row.presence = 'In game';
        row.fidelity = 'Procedural';
        const facade = component('front', 'Generated storefront', 'Procedural', 'Estimated',
          ['Placement linked by store ID. Display details are generated.']);
        creditGenerator(row, facade, 'Storefront generator', 47);
      }
      rows.push(row);
    }
  }
}

export async function optionalInventory(modules, { liveBixi = false } = {}) {
  const notes = [], unavailable = [];
  const batches = await Promise.all(['store', 'bixi'].map(async key => {
    const load = modules['./' + key + '-inventory.js'];
    if (!load) return [];
    try {
      const mod = await load();
      if (key === 'store') return await mod.loadStores();
      if (liveBixi === true) {
        try { return await mod.loadBixi({ live:true }); }
        catch { notes.push('Live BIXI availability unavailable. Showing the packaged snapshot.'); }
      }
      return await mod.loadBixi({ live:false });
    } catch {
      unavailable.push(key === 'store' ? 'store:osm:' : 'bixi:');
      notes.push('Could not load the ' + key + ' inventory. Counts exclude that supplement.');
      return [];
    }
  }));
  const frontages = modules['./procedural-storefronts.js'];
  let frontageIds = [];
  if (frontages) {
    try {
      const { PROCEDURAL_STOREFRONT_IDS, PROCEDURAL_STOREFRONTS = [] } = await frontages();
      frontageIds = PROCEDURAL_STOREFRONT_IDS;
      // Entrance surveys supplement the published business records by stable ID.
      const surveyed = new Map(PROCEDURAL_STOREFRONTS.filter(f => f.evidence).map(f => [f.id,f]));
      for (const row of batches[0]) {
        const face = surveyed.get(row.id);
        if (!face) continue;
        if (face.customModel) row.customModel = true;
        extend(row, { sources:face.sources, contributors:[], components:[
          component('entrance', 'Mapped shop entrance', 'Procedural', 'Estimated', [face.evidence,...face.sources]),
        ] });
      }
    }
    catch { notes.push('Generated storefront IDs unavailable. Some store presence records may be incomplete.'); }
  }
  return { inventory:batches.flat(), notes, frontageIds, unavailable };
}

// Only Compendium workers load the corridor supplements. A missing chunk
// must not invalidate claims against the other inventories.
const pilotTypes = { signs:'sign:', furniture:'furniture:', plexes:'plex:' };
export async function loadPilots(modules) {
  const notes = [], unavailable = [];
  const batches = await Promise.all(Object.entries(pilotTypes).map(async ([key,prefix]) => {
    const load = modules['./pilot-'+key+'.js'];
    if (!load) {
      unavailable.push(prefix);
      return [];
    }
    try {
      const rows = await (await load()).loadPilotRows();
      const ids = new Set();
      return rows.map(item => {
        const row = { area:'', address:'', x:null, z:null, ...item,
          owner:'', query:'', slug:'', pilot:'MTL-51' };
        if (!row.id.startsWith(prefix) || !text(row.id.slice(prefix.length)) || ids.has(row.id) ||
            !text(row.name) || !text(row.category) || !['object','segment'].includes(row.kind) ||
            !['In game','Research','Site'].includes(row.status) || !presences.includes(row.presence) ||
            !fidelities.includes(row.fidelity) || !row.sources.length || !row.components.length) {
          throw Error('Invalid pilot entry ' + row.id);
        }
        validateComponents(row);
        ids.add(row.id);
        // The PR authors implemented rendering. Source observations belong
        // to the municipality and OSM, including records left unplaced.
        const placement = row.components.find(c => c.id === 'placement' || c.id === row.id+':placement');
        if (row.presence === 'In game' && placement) {
          if (key === 'furniture') creditGenerator(row, placement, 'Furniture placement code', 52);
          if (key === 'signs') creditGenerator(row, placement, 'Sign placement code', 54);
        }
        return row;
      });
    } catch {
      unavailable.push(prefix);
      notes.push('Could not load Saint-Denis '+key+'. Counts exclude that supplement.');
      return [];
    }
  }));
  return { rows:batches.flat(), notes, unavailable };
}

// A mapped feature may already have a canonical footprint or catalogue ID.
// Attach evidence to that entry without replacing its work status or geometry.
export function mergePilot(rows, pilot) {
  const targets = new Map();
  for (const row of pilot) {
    if (row.targetId) targets.set(row.targetId,null);
    else rows.push(row);
  }
  if (!targets.size) return [];
  const notes = [];
  for (const row of rows) if (targets.has(row.id)) targets.set(row.id,row);
  for (const item of pilot) {
    if (!item.targetId) continue;
    const row = targets.get(item.targetId);
    if (!row) {
      notes.push('Could not load the pilot evidence for '+item.targetId+'.');
      continue;
    }
    extend(row,item);
    row.pilot = item.pilot;
    row.kind = item.kind;
    row.pilotId = item.id;
  }
  return notes;
}
