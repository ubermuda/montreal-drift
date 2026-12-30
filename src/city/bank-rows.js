// Compendium worker only. The bank index owns identity, the renderer owns signs.
import { validateComponents } from './compendium.js';

const terms = {
  bank:'bank banks banque banques branch branches succursale succursales',
  caisse:'bank banks banque banques branch branches succursale succursales caisse caisses populaire credit union coopérative',
  atm:'atm atms guichet guichets automatique automatiques cash machine distributeur billets gab',
};
const names = {
  BMO:'Bank of Montreal Banque de Montréal',
  RBC:'Royal Bank of Canada Banque Royale du Canada',
  TD:'TD Canada Trust Toronto Dominion',
  'TD Canada Trust':'Toronto Dominion',
  CIBC:'Canadian Imperial Bank of Commerce Banque Canadienne Impériale de Commerce',
  'Banque Nationale':'National Bank of Canada BNC NBC',
  'Banque Scotia':'Scotiabank Bank of Nova Scotia',
  'Banque Laurentienne':'Laurentian Bank',
};

async function coverage(modules, notes) {
  const signs = new Map();
  for (const file of ['./procedural-storefronts.js','./bank-frontages.js']) {
    if (!modules[file]) continue;
    try {
      const { BANK_FRONTAGE_IDS, BANK_FRONTAGES, PROCEDURAL_STOREFRONTS } = await modules[file]();
      const faces = BANK_FRONTAGES ?? PROCEDURAL_STOREFRONTS ?? [];
      const labels = new Map(faces.map(face => [face.id,face.name]));
      for (const id of BANK_FRONTAGE_IDS ?? labels.keys()) signs.set(id,{ file, name:labels.get(id) });
    } catch {
      notes.push('Bank sign coverage incomplete. Unconfirmed locations remain searchable.');
    }
  }
  return signs;
}

export async function bankRows(inventory, modules, notes) {
  const load = modules['./bank-index.js'];
  if (!load) return inventory;
  try {
    const { loadBanks } = await load();
    const banks = await loadBanks();
    const before = notes.length;
    const signs = await coverage(modules, notes);
    const missing = notes.length !== before || !modules['./bank-frontages.js'];
    const owners = new Map();
    for (const bank of banks) {
      if (!bank.name || !Object.hasOwn(terms,bank.kind) || !bank.sources?.length ||
          !Number.isFinite(bank.x) || !Number.isFinite(bank.z)) throw Error('Invalid bank');
      for (const id of [bank.id,...(bank.aliases || [])]) {
        if (!id.startsWith('store:') || owners.has(id)) throw Error('Invalid bank identity');
        owners.set(id,bank);
      }
    }
    // Remove only exact source identities. A branch can share an address with
    // another tenant or a separately mapped cash machine.
    const stores = new Map(), other = [];
    for (const row of inventory) {
      if (owners.has(row.id)) stores.set(row.id,row);
      else other.push(row);
    }
    for (const bank of banks) {
      const { id, name, brand, kind, x, z, address, area, aliases = [] } = bank;
      const keys = [id,...aliases];
      const group = keys.map(key => stores.get(key)).filter(Boolean);
      const first = group[0];
      const signId = keys.find(key => signs.has(key));
      const sign = signs.get(signId);
      const sources = [...new Set([...bank.sources,...group.flatMap(r => r.sources)])];
      const components = [...(first?.components || [])];
      if (!first) components.push({ id:'location', name:'Mapped location', fidelity:'Unknown', confidence:'Estimated',
        evidence:sources, contributors:[] });
      if (sign && sign.file === './bank-frontages.js') {
        components.push({ id:'bank-front', name:'Generated bank sign', fidelity:'Procedural', confidence:'Estimated',
          evidence:['src/city/bank-frontages.js · '+signId+' · Estimated placement and original fictional lettering.'],contributors:[] });
      }
      const row = {
        query:'', slug:'', owner:'', ...first, id, aliases, x,z, address, area, category:'Storefronts',
        tenant:name, name:sign?.name || name, brand, bankKind:kind, businessType:'Banks and ATMs', storeType:kind,
        status:sign ? 'In game' : 'Research', presence:sign ? 'In game' : missing ? 'Unknown' : 'Absent',
        fidelity:sign ? 'Procedural' : 'Unknown', components, sources, contributors:first?.contributors || [],
        businessTerms:[terms[kind],names[brand],...group.map(r=>[r.tenant,r.brand,r.address].join(' '))].join(' '),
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
