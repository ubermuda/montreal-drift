// Imported only by the contributor page. Game and gallery never fetch this index.
import { PREVIEWS } from './registry.js';
import { catalog } from './catalog.js';
import { BRANDS } from './brands.js';
import { assembleRegistry, decodeIndex } from './contribution-rows.js';
import buildings from '../../docs/landmarks/buildings.tsv?raw';
import outdoors from '../../docs/landmarks/outdoors.tsv?raw';
import claims from '../../docs/landmarks/claims.tsv?raw';

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Registry data unavailable: '+response.status);
  return response;
}

async function footprints() {
  const response = await get(new URL('./footprints.bin',import.meta.url));
  const decoded = response.body.pipeThrough(new DecompressionStream('gzip'));
  return decodeIndex(await new Response(decoded).text());
}

export async function loadRegistry() {
  const city = import.meta.env.BASE_URL+'city/';
  const [map,shops,bridges,index] = await Promise.all([
    get(city+'map.json').then(r=>r.json()),
    get(city+'stores.json').then(r=>r.json()),
    get(new URL('./bridges.json',import.meta.url)).then(r=>r.json()),
    footprints()
  ]);
  const stores = shops.filter(s=>BRANDS[s.brand]).map(({brand,faces})=>{
    const {name,address,x,z} = BRANDS[brand];
    return {id:brand,name,address:address || '',x:x ?? faces[0].x,z:z ?? faces[0].z};
  });
  return assembleRegistry({ entries:catalog(map.landmarks,PREVIEWS), map, stores, bridges, buildings, outdoors, claims, index });
}
