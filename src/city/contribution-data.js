// Imported only by the contributor page. Game and gallery never fetch this index.
import { PREVIEWS } from './registry.js';
import { catalog } from './catalog.js';
import { STOREFRONTS } from './brands.js';
import { assembleRegistry, decodeIndex } from './contribution-rows.js';
import { mergeInventory, optionalInventory, loadPilots } from './compendium.js';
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

const pilots = import.meta.glob(['./pilot-signs.js', './pilot-furniture.js', './pilot-plexes.js']);
const modules = import.meta.glob(['./*-inventory.js', './procedural-storefronts.js']);

// Refresh availability by station ID without rebuilding the footprint index.
export async function loadBixiRows({ live = false } = {}) {
  const key = './bixi-inventory.js';
  const { inventory } = await optionalInventory({ [key]:modules[key] }, { liveBixi:live });
  const rows = [];
  mergeInventory(rows, [], inventory, ()=>'');
  return rows;
}

export async function loadRegistry({ liveBixi = false, frontageIds } = {}) {
  const city = import.meta.env.BASE_URL+'city/';
  const [map,bridges,index,extra,pilot] = await Promise.all([
    get(city+'map.json').then(r=>r.json()),
    get(new URL('./bridges.json',import.meta.url)).then(r=>r.json()),
    footprints(),
    optionalInventory(modules, { liveBixi }), loadPilots(pilots)
  ]);
  const data = assembleRegistry({
    entries:catalog(map.landmarks,PREVIEWS), map, stores:STOREFRONTS, bridges, buildings, outdoors, claims, index,
    inventory:extra.inventory, pilot:pilot.rows, unavailable:[...extra.unavailable,...pilot.unavailable], frontageIds:frontageIds ?? extra.frontageIds,
  });
  data.notes.push(...extra.notes,...pilot.notes);
  return data;
}
