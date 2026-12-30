// Imported only by the contributor page. Game and gallery never fetch this index.
import { loadOutdoorInventory } from './outdoor-rows.js';
import { PREVIEWS } from './registry.js';
import { catalog } from './catalog.js';
import { STOREFRONTS } from './brands.js';
import { assembleRegistry, decodeIndex } from './contribution-rows.js';
import { mergeInventory, optionalInventory } from './compendium.js';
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

const modules = import.meta.glob(['./*-inventory.js', './park-amenities.js', './procedural-storefronts.js', './cycle-presence.js']);

async function cycling() {
  try {
    const { loadCycleNetwork } = await import('./cycle-network.js');
    const cycles = await loadCycleNetwork();
    const loadCoverage = modules['./cycle-presence.js'];
    if (!loadCoverage) return { cycles };
    try {
      const { cyclePresence } = await loadCoverage();
      return { cycles, cyclePresence };
    } catch {
      return { cycles, note:'Cycling renderer coverage unavailable. Showing the mapped segments.' };
    }
  } catch {
    return { cycles:[], note:'Could not load cycling segments. Other categories are still available.' };
  }
}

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
  const [map,bridges,index,extra,bikes,parks] = await Promise.all([
    get(city+'map.json').then(r=>r.json()),
    get(new URL('./bridges.json',import.meta.url)).then(r=>r.json()),
    footprints(),
    optionalInventory(modules, { liveBixi }),
    cycling(), loadOutdoorInventory(modules)
  ]);
  extra.notes.push(...parks.notes);
  extra.unavailable.push(...parks.unavailable);
  if (!bikes.cycles.length) extra.unavailable.push('cycle:');
  if (bikes.note) extra.notes.push(bikes.note);
  const data = assembleRegistry({
    outdoorRows:parks.rows, cycles:bikes.cycles, cyclePresence:bikes.cyclePresence,
    entries:catalog(map.landmarks,PREVIEWS), map, stores:STOREFRONTS, bridges, buildings, outdoors, claims, index,
    inventory:extra.inventory, unavailable:extra.unavailable, frontageIds:frontageIds ?? extra.frontageIds,
  });
  data.notes.push(...extra.notes);
  return data;
}
