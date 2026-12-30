import { culture } from './culture.js';

const library = 'Bibliothèque et Archives nationales du Québec · CC BY 4.0 · https://www.donneesquebec.ca/recherche/dataset/bibliotheques-du-quebec';
const museum = 'Société des musées du Québec · CC BY 4.0 · https://www.donneesquebec.ca/recherche/dataset/institutions-museales-du-guide-des-musees-du-quebec';
const city = 'Ville de Montréal · CC BY 4.0 · https://donnees.montreal.ca/dataset/lieux-d-interet';
const osm = '© OpenStreetMap contributors (ODbL) · https://www.openstreetmap.org/';

function evidence(site) {
  const sources = [];
  if (site.id.startsWith('library:')) sources.push(library);
  if (/^museum:[a-f0-9]{32}$/.test(site.id)) sources.push(museum);
  if (site.cityId) sources.push('L' + site.cityId + ' · ' + city);
  if (site.osm) sources.push(osm + site.osm);
  if (site.entrance) sources.push(osm + 'node/' + site.entrance);
  if (site.source) sources.push(site.source);
  if (site.position === 'address') sources.push('Ville de Montréal · CC BY 4.0 · City address index in public/city/gps.json');
  if (site.model) sources.push('buildings/' + site.model + '/building.json');
  return sources;
}

// Reuse the hand model or its linked research record. Keep the original
// contribution ID, claims, footprint query and preview slug intact.
export function mergeCulture(rows, aliases, areaFor) {
  const byKey = new Map(), added = [];
  for (const row of rows) {
    byKey.set(row.id, row);
    for (const source of row.sources) {
      const key = /^(L\d+|G-?\d+,-?\d+) ·/.exec(source)?.[1];
      if (key) byKey.set(key, row);
    }
  }
  for (const site of culture) {
    const { id, model, cityId, x, z, address, name, category, entrance, note } = site;
    const keys = [model && 'model:' + model, cityId && 'L' + cityId, ...(site.gps || []).map(([x,z]) => 'G' + x + ',' + z)];
    let row = keys.map(key => byKey.get(key)).find(r => r && !r.cultureTerms);
    // A host building (chapel or bank) and a museum inside have distinct
    // identities. Likewise a temporary venue must not inherit the old footprint.
    const related = row?.slug && !model ? row : null;
    if (related || (row?.x != null && Math.hypot(row.x - x, row.z - z) > 120)) row = null;
    if (!row) {
      row = { id, name, x, z, address, area:areaFor(x,z), owner:'',slug:'',query:'',
        status:'Site',presence:'Unknown',fidelity:'Unknown',sources:[],components:[],contributors:[] };
      if (related) {
        row.relatedSites = [{ id:related.id, name:related.name }];
        (related.relatedSites ??= []).push({ id, name });
      }
      added.push(row);
    } else {
      aliases.set(id,row.id);
      (row.aliases ??= []).push(id);
      if (!row.slug) Object.assign(row, { name, address:address || row.address });
      if (row.x == null) Object.assign(row, { x, z });
    }
    row.category = category;
    row.cultureTerms = [...site.names,site.terms,site.municipality,address].join(' ');
    const sources = evidence(site);
    row.sources = [...new Set([...row.sources,...sources])];
    const label = entrance ? 'Mapped main entrance' : 'Estimated site point';
    const detail = [site.english, address, 'GPS · x ' + x + ', z ' + z, note].filter(Boolean).join(' · ');
    row.components = [...row.components, { id:'culture-location', name:label,
      fidelity:entrance ? 'Verified' : 'Unknown', confidence:entrance ? 'Confirmed' : 'Estimated',
      evidence:[detail,...sources], contributors:[] }];
  }
  return added;
}
