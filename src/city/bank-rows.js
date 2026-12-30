// Compendium worker only. The bank index owns identity, the renderer owns signs.
import { validateComponents } from './compendium.js';

const types = { bank:'Bank branch · Succursale', caisse:'Credit union · Caisse', atm:'ATM · Guichet automatique' };

async function coverage(modules, notes) {
  const signs = new Map();
  let complete = true;
  for (const file of ['./procedural-storefronts.js','./bank-frontages.js']) {
    if (!modules[file]) { complete = false; continue; }
    try {
      const { BANK_FRONTAGE_IDS, BANK_FRONTAGES, PROCEDURAL_STOREFRONTS } = await modules[file]();
      const faces = BANK_FRONTAGES ?? PROCEDURAL_STOREFRONTS ?? [];
      const byId = new Map(faces.map(face => [face.id,face]));
      for (const id of BANK_FRONTAGE_IDS ?? byId.keys()) signs.set(id,{ ...byId.get(id), module:file });
    } catch {
      complete = false;
      notes.push('Bank sign coverage unavailable for some sites. Unconfirmed locations remain searchable.');
    }
  }
  return { signs, complete };
}

// The municipal snapshot still lists the former Laurendeau caisse. Retain
// the historical ID and evidence even when the optional bank index is offline.
export async function bankRows(inventory, modules, notes) {
  const old = inventory.findIndex(row => row.id === 'store:mtl:f5a2ddbe-5cb7-478a-b984-d4ce56444918');
  if (old >= 0) {
    const row = inventory[old];
    const title = 'Former tenant · ' + row.tenant;
    inventory[old] = { ...row, tenant:title, name:title, businessType:'Former tenant', occupancyNote:'Historical listing. Centre Hortense-Duclos occupies this address.',
      sources:[...row.sources, 'docs/banks.md · Former branch at 5599 rue Laurendeau',
        'https://www.portailconstructo.com/actualites/inauguration_centre_hortense_duclos'] };
  }
  const load = modules['./bank-index.js'];
  if (!load) return inventory;
  try {
    const { loadBanks } = await load();
    const banks = await loadBanks();
    if (!banks.length) throw Error('Empty bank index');
    const { signs, complete } = await coverage(modules, notes);
    // A secondary source may already have its own store ID. Join only the
    // primary URL of that record, never an address or the nearest map point.
    const owners = new Map(), ids = new Set();
    for (const bank of banks) {
      if (!bank.id.startsWith('store:') || ids.has(bank.id) || !bank.name ||
          !Object.hasOwn(types,bank.kind) || !bank.sources?.length ||
          !Number.isFinite(bank.x) || !Number.isFinite(bank.z)) throw Error('Invalid bank');
      ids.add(bank.id);
      for (const url of bank.sources) {
        if (!url.startsWith('https://')) continue;
        if (owners.has(url)) throw Error('Duplicate bank source');
        owners.set(url,bank.id);
      }
    }
    const stores = new Map(), linked = new Map(), other = [];
    for (const row of inventory) {
      const id = ids.has(row.id) ? row.id : owners.get(row.provenance?.url);
      if (!id) { other.push(row); continue; }
      stores.set(row.id,row);
      if (id !== row.id) {
        if (!linked.has(id)) linked.set(id,[]);
        linked.get(id).push(row.id);
      }
    }
    for (const bank of banks) {
      const { id, name, brand, kind, x, z, address, area } = bank;
      const aliases = linked.get(id) || [];
      const keys = [id,...aliases];
      const group = keys.map(key => stores.get(key)).filter(Boolean);
      const first = stores.get(id);
      const signId = keys.find(key => signs.has(key));
      const sign = signs.get(signId);
      const sources = [...new Set([...bank.sources,...group.flatMap(r => r.sources)])];
      if (!first) {
        if (sources.some(s=>s.startsWith('https://www.openstreetmap.org/'))) sources.push('© OpenStreetMap contributors (ODbL 1.0)');
        if (sources.some(s=>s.startsWith('https://donnees.montreal.ca/'))) sources.push('Ville de Montréal (CC BY 4.0)');
      }
      sources.push('docs/banks.md · Snapshot and matching method');
      const components = [...(first?.components || [])];
      if (aliases.length) components.push({ id:'bank-match', name:'Bank record reconciliation', fidelity:'Unknown',
        confidence:'Estimated', evidence:['docs/banks.md · Likely matches from the mapped and municipal records.', ...aliases], contributors:[] });
      if (!first) components.push({ id:'location', name:'Mapped location', fidelity:'Unknown', confidence:'Estimated',
        evidence:sources, contributors:[] });
      if (sign?.module === './bank-frontages.js') {
        const references = sign.sources || [];
        sources.push(...references.filter(url => !sources.includes(url)), 'docs/bank-frontages.md');
        components.push({ id:'bank-front', name:'Generated bank sign', fidelity:'Procedural', confidence:'Estimated',
          evidence:[...references, 'src/city/bank-frontages.js · '+signId+' · Estimated placement and original fictional lettering.'],contributors:[] });
      }
      const row = {
        query:'', slug:'', owner:'', ...first, id, aliases, x,z, address, area, category:'Storefronts',
        tenant:name, name:sign?.name || name, brand, bankKind:kind, businessType:'Banks and ATMs', storeType:types[kind],
        customModel:sign?.module === './bank-frontages.js', status:sign ? 'In game' : 'Research', presence:sign ? 'In game' : complete ? 'Absent' : 'Unknown',
        fidelity:sign ? 'Procedural' : 'Unknown', components, sources, contributors:first?.contributors || [],
        businessTerms:group.map(r=>[r.tenant,r.brand,r.address].join(' ')).join(' '),
      };
      validateComponents(row);
      other.push(row);
    }
    return other;
  } catch {
    notes.push('Bank index unavailable. Showing the original store records.');
    return inventory;
  }
}
