// Compendium/GPS only. The renderer has no dependency on the real tenant names.
import data from './fuel.json' with { type:'json' };
import { loadStores } from './store-inventory.js';

const operator = {
  'way:345473071':'https://www.esso.ca/fr-ca/find-station/montreal-qc-esso-200330062',
  'node:12378802628':'https://www.petro-canada.ca/fr/entreprises/petro-pass-pres-de-chez-moi/455-rue-guy-montral',
};
const url = id => 'https://www.openstreetmap.org/'+id.replace(':','/');

export async function loadFuel(stores) {
  const rows = [];
  for (const row of stores ?? await loadStores()) {
    // A fuel POI can be a secondary source on a merged convenience store.
    const keys = [row.provenance?.sourceId, ...row.sources.map(s =>
      s.match(/^https:\/\/www.openstreetmap.org\/(node|way|relation)\/(\d+)$/)?.slice(1).join(':'))];
    const id = keys.find(k => Object.hasOwn(data.sites,k));
    if (!id && row.storeType !== 'fuel') continue;
    const site = data.sites[id];
    const sources = new Set(row.sources);
    const components = [...row.components];
    if (operator[id]) sources.add(operator[id]);
    if (id) {
      sources.add(url(id));
      sources.add('© OpenStreetMap contributors (ODbL 1.0) · '+data.snapshot);
    }
    function add(key,name,ids,description,confirmed=false) {
      const links = ids.map(url);
      links.forEach(link => sources.add(link));
      components.push({id:key,name,fidelity:confirmed ? 'Verified' : 'Procedural',
        confidence:confirmed ? 'Confirmed' : 'Estimated',contributors:[],evidence:[description,...links]});
    }
    if (site?.roof) {
      add('fuel-roof','Mapped canopy',[site.roof],'Mapped perimeter. Height, trim, underside lighting and pavement are estimates.');
      const pumps = site.islands.map(p=>p[2]).filter(Boolean);
      if (pumps.length) add('fuel-pumps','Mapped dispenser positions',pumps,'Individual dispenser points on the map.',true);
      add('fuel-islands','Pump islands',site.drives,
        (pumps.length ? 'Based on mapped pump points.' : site.drives.length ? 'Estimated from canopy and service lanes.' : 'Estimated from canopy alone.')+
        ' Island dimensions, supports and equipment are illustrative. Sign lettering is fictional.');
      if (site.sign) add('fuel-sign','Roadside sign',[site.sign[2]],'Mapped branded sign location. Estimated size and orientation. No price feed.');
    }
    rows.push({...row, kind:'fuel',category:'Fuel stations',components,sources:[...sources],
      ...(site?.roof ? {modeled:true,status:'In game',presence:'In game',fidelity:'Procedural'} : {})});
  }
  return rows;
}
