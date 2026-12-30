// Imported only by the contributor page. Game and gallery never fetch this index.
import { PREVIEWS } from './registry.js';
import { catalog } from './catalog.js';
import { STOREFRONTS } from './brands.js';
import { assembleRegistry, decodeIndex } from './contribution-rows.js';
import { optionalInventory } from './compendium.js';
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
  const [map,bridges,index,extra] = await Promise.all([
    get(city+'map.json').then(r=>r.json()),
    get(new URL('./bridges.json',import.meta.url)).then(r=>r.json()),
    footprints(),
    optionalInventory(import.meta.glob('./*-inventory.js'))
  ]);
  const data = assembleRegistry({ entries:catalog(map.landmarks,PREVIEWS), map, stores:STOREFRONTS, bridges, buildings, outdoors, claims, index, inventory:extra.inventory });
  data.notes.push(...extra.notes);
  return data;
}
