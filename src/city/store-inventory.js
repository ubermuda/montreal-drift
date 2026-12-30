// Loaded by the Compendium worker only. The driving game needs just brands.js.
import { annotateGroceries } from './grocery-classification.js';
import frontages from './store-frontages.json' with { type: 'json' };
import { STOREFRONTS } from './brands.js';

// A shop may have several walls or share its address with another tenant.
// Join reviewed OSM identities, never the closest point or the name alone.
const modeledNodes = {
  atchoum: 11139887018, moudugenou: 1290835426, cafefrette: 4402893843,
  cinesieste: 229609745, tricottard: 1069809077, grosbobo: 988366381,
  essouffles: 3329147581, piedsgauches: 11075707276,
};

const datasets = {
  mtl: 'locaux-commerciaux',
  food: 'etablissements-alimentaires',
};
function sourceUrl(key) {
  const [source, id] = key.split(':');
  return datasets[source]
    ? 'https://donnees.montreal.ca/dataset/' + datasets[source] + '#' + encodeURIComponent(id)
    : 'https://www.openstreetmap.org/' + source + '/' + id;
}

const municipal = {
  license:'CC BY 4.0', attribution:'Ville de Montréal',
  licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
};

async function snapshot() {
  const url = new URL('./store-inventory.bin', import.meta.url);
  // Node's offline checks read the same packaged asset as the browser worker.
  const response = url.protocol === 'file:' && globalThis.process?.getBuiltinModule
    ? new Response(await process.getBuiltinModule('node:fs/promises').readFile(url))
    : await fetch(url);
  if (!response.ok) throw Error('Store inventory unavailable: ' + response.status);
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  if (data.version !== 2) throw Error('Unknown store inventory format');
  return data;
}

export async function loadStores() {
  const data = await snapshot();
  const models = new Map(STOREFRONTS.map(shop => ['node:' + modeledNodes[shop.id], shop]));
  const osm = {license:data.license, attribution:data.attribution, licenseUrl:data.source};
  const credit = key => {
    const source = key.split(':')[0];
    const stamp = data.stamps[source === 'mtl' ? 'occupancy' : source];
    return stamp ? 'Ville de Montréal (CC BY 4.0) · ' + stamp : '';
  };
  const rows = data.rows.map(([key, tenant, storeType, brand, address, area, x, z, stamp, duplicates, addressSource, businessType]) => {
    const shop = models.get(key) ?? duplicates.map(id => models.get(id)).find(Boolean);
    const city = !!datasets[key.split(':')[0]];
    const id = shop ? 'store:' + shop.id : (city ? 'store:' : 'store:osm:') + key;
    const frontage = frontages[id];
    const sources = [sourceUrl(key), credit(key) || data.attribution + ' (' + data.license + ') · ' + stamp,
      ...duplicates.map(sourceUrl), ...new Set(duplicates.map(credit).filter(Boolean))];
    const contributors = [];
    const components = [{
      id:'location', name:'Mapped business location', fidelity:'Unknown',
      confidence:key.startsWith('node:') ? 'Unknown' : 'Estimated',
      evidence:[sourceUrl(key), 'Snapshot only. Current trading status and entrance position are unverified.'],
      contributors:[],
    }];
    if (frontage) {
      sources.push(...frontage.sources.filter(url => !sources.includes(url)));
      components.push({id:'entrance', name:'Mapped entrance near wall', fidelity:'Unknown',
        confidence:'Estimated', evidence:[frontage.evidence, ...frontage.sources], contributors:[]});
    }
    if (shop) {
      sources.push('Mapped tenant · ' + tenant);
      sources.push('docs/stores.md · ' + shop.id, 'public/city/stores.json', 'https://github.com/ubermuda/montreal-drift/pull/27');
      contributors.push({name:'claude-force-one', role:'Storefront pull request #27'});
      components.push({id:'front', name:'Storefront details', fidelity:'Hand-modelled', confidence:'Estimated',
        evidence:['docs/stores.md · ' + shop.id], contributors});
    }
    return {
      id, businessType, frontage,
      name:shop?.name ?? tenant, category:'Storefronts', status:shop ? 'In game' : 'Research',
      area, address:shop?.address ?? address, query:'', slug:'', owner:'',
      x:shop?.x ?? x, z:shop?.z ?? z,
      modeled:!!shop, storeType, tenant, brand,
      presence:shop ? 'In game' : 'Absent', fidelity:shop ? 'Hand-modelled' : 'Unknown',
      components, contributors, sources,
      provenance:{
        url:sources[0], sourceId:key, ...(city ? municipal : osm),
        snapshot:stamp, areaEstimated:true, position:shop ? 'model wall' : city ? 'municipal point' : key.startsWith('node:') ? 'map pin' : 'estimated from geometry',
        addressSource:shop ? 'docs/stores.md' : address ? sourceUrl(addressSource || key) : '',
        duplicates:duplicates.map(sourceUrl),
      },
    };
  });
  return annotateGroceries(rows);
}
