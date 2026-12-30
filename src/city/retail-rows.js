// Compendium worker only. Never send the full store inventory to the GPS.
import { cafeRows } from './cafe-rows.js';
import { extend, validateComponents } from './compendium.js';

export async function retailRows(stores, modules) {
  const notes = [], unavailable = [];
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
        row.name = signs.get(id) || row.name;
        row.presence = 'In game';
        row.fidelity = 'Procedural';
        row.components = [...row.components, { id:'cafe-front',name:'Generated storefront',fidelity:'Procedural',
          confidence:'Estimated',evidence:['docs/cafe-frontages.md','src/city/cafe-frontages.js · ' + id + ' · Estimated wall placement and invented lettering.'],contributors:[] }];
      }
    } catch { notes.push('Café storefront coverage unavailable.'); }
  }
  inventory.push(...cafes);
  const fuel = modules['./fuel-inventory.js'];
  if (fuel) {
    try {
      const stations = await (await fuel()).loadFuel();
      const ids = new Set();
      for (const station of stations) {
        if (!station.id || ids.has(station.id)) throw Error('Duplicate fuel ID');
        validateComponents(station);
        ids.add(station.id);
      }
      const existing = new Map(inventory.map(row => [row.id,row]));
      for (const station of stations) {
        const row = existing.get(station.id);
        if (!row) inventory.push(station);
        else {
          extend(row,station);
          Object.assign(row,{ ...station, sources:row.sources, components:row.components,
            contributors:row.contributors,address:station.address || row.address });
        }
      }
    } catch {
      unavailable.push('fuel:');
      notes.push('Fuel coverage unavailable. Showing packaged store records.');
    }
  }
  return {inventory,notes,unavailable};
}
