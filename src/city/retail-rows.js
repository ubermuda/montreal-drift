// Compendium worker only. Never send the full store inventory to the GPS.
import { bankRows } from './bank-rows.js';
import { cafeRows } from './cafe-rows.js';
import { validateComponents } from './compendium.js';

export async function retailRows(stores, modules) {
  const notes = [];
  const cafes = cafeRows(stores);
  const represented = new Set(cafes.flatMap(row => [row.id,...(row.aliases || [])]));
  const inventory = stores.filter(row => !represented.has(row.id));
  const frontages = modules['./cafe-frontages.js'];
  if (frontages) {
    try {
      const { CAFE_FRONTAGE_IDS, CAFE_FRONTAGES = [] } = await frontages();
      const ids = new Set(CAFE_FRONTAGE_IDS);
      const signs = new Map(CAFE_FRONTAGES.map(face => [face.id,face.name]));
      for (const row of cafes) {
        const id = [row.id,...(row.aliases || [])].find(key => ids.has(key));
        if (!id) continue;
        row.customModel = true;
        row.name = signs.get(id) || row.name;
        row.presence = 'In game';
        row.fidelity = 'Procedural';
        row.components = [...row.components, { id:'cafe-front',name:'Generated storefront',fidelity:'Procedural',
          confidence:'Estimated',evidence:['docs/cafe-frontages.md','src/city/cafe-frontages.js · ' + id + ' · Estimated wall placement and invented lettering.'],contributors:[] }];
      }
    } catch { notes.push('Café storefront coverage unavailable.'); }
  }
  inventory.push(...cafes);
  // Fuel rows already include all source-store evidence. Replace by exact ID
  // in this snapshot only, including stations mapped as convenience stores.
  const fuel = modules['./fuel-inventory.js'];
  if (fuel) {
    try {
      const { loadFuel } = await fuel();
      const data = (await modules['./fuel.json']?.())?.default;
      const stations = await loadFuel(inventory.filter(row => row.id.startsWith('store:')));
      const byId = new Map();
      const signs = new Map(Object.values(data?.sites ?? {}).filter(site => site.roof)
        .map(site => ['https://www.openstreetmap.org/' + site.roof.replace(':','/'),site.label]));
      for (const row of stations) {
        if (!row.id || byId.has(row.id)) throw Error('Duplicate station ID');
        validateComponents(row);
        const roof = row.components.find(c => c.id === 'fuel-roof');
        const sign = roof?.evidence.map(source => signs.get(source)).find(Boolean);
        byId.set(row.id,{ ...row, name:sign || row.name, businessTerms:row.brand?.replace(/[- ]/g,'') });
      }
      for (const [i,row] of inventory.entries()) {
        if (byId.has(row.id)) inventory[i] = byId.get(row.id);
      }
    } catch {
      notes.push('Fuel coverage unavailable. Showing packaged store records.');
    }
  }
  return { inventory:await bankRows(inventory,modules,notes), notes };
}
