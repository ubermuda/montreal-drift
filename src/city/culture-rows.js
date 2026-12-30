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
  const byKey = new Map(), added = [], retired = new Set();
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
    // Only reviewed source keys can match. Reject old locations after a move.
    const linked = [...new Set(keys.map(key => byKey.get(key)))].filter(r =>
      r && !r.cultureTerms && !retired.has(r) && (r.x == null || Math.hypot(r.x - x, r.z - z) <= 120));
    // A museum inside a bank or chapel is distinct from the host building.
    const related = linked.find(r => r.slug && r.slug !== model);
    let row = linked.find(r => r.slug && r.slug === model) ||
      linked.find(r => r.id.startsWith('fp:')) || linked.find(r => !r.slug);
    const historical = linked.map(r => r.name);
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
      if (!row.slug) {
        // A footprint may also contain a second venue.
        if (!row.name.includes(' · ')) row.name = name;
        if (address) row.address = address;
      }
      if (row.x == null) Object.assign(row, { x, z });
      for (const lead of linked) {
        if (lead === row || !lead.id.startsWith('lead:') || lead.status !== 'Research' || lead.owner) continue;
        retired.add(lead);
        aliases.set(lead.id,row.id);
        row.aliases.push(lead.id);
        row.sources = [...row.sources,...lead.sources];
      }
    }
    row.category = category;
    row.cultureTerms = [...historical,...site.names,site.terms,site.municipality,address].join(' ');
    const sources = evidence(site);
    row.sources = [...new Set([...row.sources,...sources])];
    const label = entrance ? 'Mapped main entrance' : 'Estimated site point';
    const detail = [site.english, address, (site.closed || site.offMap ? 'Compendium only · x ' : 'GPS · x ') + x + ', z ' + z, note].filter(Boolean).join(' · ');
    row.components = [...row.components, { id:'culture-location', name:label,
      fidelity:entrance ? 'Verified' : 'Unknown', confidence:entrance ? 'Confirmed' : 'Estimated',
      evidence:[detail,...sources], contributors:[] }];
  }
  for (let i = rows.length - 1; i >= 0; i--) if (retired.has(rows[i])) rows.splice(i,1);
  return added;
}
