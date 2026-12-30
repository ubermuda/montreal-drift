// Registry worker only. Reuse read-only defaults across hundreds of thousands
// of map rows. An edit replaces arrays on one row, never the shared contents.
const empty = Object.freeze([]);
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
  const generated = !!info.mode && !landmark && !steps;
  const fidelity = generated ? 'Procedural' : 'Hand-modelled';
  const contributors = info.author ? [{ name: info.author, role: 'Modelling' }] : empty;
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
  return { presence:'In game', fidelity, sources, contributors:empty, components };
}

const fidelities = ['Unknown', 'Procedural', 'Verified', 'Hand-modelled'];
const presences = ['Unknown', 'Absent', 'In game', 'Preview only'];
const text = value => typeof value === 'string' && !!value.trim();
const strings = list => Array.isArray(list) && list.every(text);
const unique = (items, key) => new Set(items.map(key)).size === items.length;
const creditKey = c => JSON.stringify([c.name, c.role]);
function credits(list) {
  return Array.isArray(list) && list.every(c => text(c?.name) && text(c.role)) && unique(list, creditKey);
}

function validateComponents(row) {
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
    linkSources(row, record);
    const merge = (previous, added) => [...new Map([...previous, ...added].map(c => [creditKey(c), c])).values()];
    row.contributors = merge(row.contributors, record.contributors);
    const parts = new Map(row.components.map(c => [c.id, c]));
    for (const c of record.components) {
      const previous = parts.get(c.id);
      parts.set(c.id, previous ? { ...c, contributors:merge(previous.contributors, c.contributors) } : c);
    }
    row.components = [...parts.values()];
    pending.delete(row.id);
  }
  if (pending.size) throw Error('Unknown contribution ID ' + pending.keys().next().value);
}

// Keep inventory metadata even for the eight original shops, but let the
// live catalogue own their signs, wall coordinates and playable status.
export function mergeInventory(rows, shops, inventory, areaFor) {
  const existing = new Map(shops.map(row => [row.id, row]));
  const seen = new Set();
  for (const item of inventory) {
    if (!/^(store|bixi):.+/.test(item.id) || seen.has(item.id)) throw Error('Invalid inventory ID ' + item.id);
    seen.add(item.id);
    const shop = existing.get(item.id);
    const sources = item.sources ?? (text(item.provenance) ? [item.provenance] : []);
    const row = {
      ...item,
      area: item.area || areaFor(item.x, item.z),
      presence: item.presence ?? (item.status === 'In game' ? 'In game' : 'Unknown'),
      fidelity: item.fidelity ?? (item.status === 'In game' ? 'Procedural' : 'Unknown'),
      components: item.components ?? empty, contributors: item.contributors ?? empty, sources,
    };
    if (!presences.includes(row.presence) || !fidelities.includes(row.fidelity)) throw Error('Invalid inventory details ' + row.id);
    validateComponents(row);
    if (shop) {
      linkSources(shop, row);
      Object.assign(shop, { ...row, ...shop, modeled:true });
    } else rows.push(row);
  }
}

export async function optionalInventory(modules) {
  const notes = [];
  const batches = await Promise.all(['store', 'bixi'].map(async key => {
    const load = modules['./' + key + '-inventory.js'];
    if (!load) return [];
    try {
      const mod = await load();
      return await (key === 'store' ? mod.loadStores() : mod.loadBixi());
    } catch {
      notes.push('Could not load the ' + key + ' inventory. Counts exclude that supplement.');
      return [];
    }
  }));
  return { inventory:batches.flat(), notes };
}
