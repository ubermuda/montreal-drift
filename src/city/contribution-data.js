// Imported only by the contributor page. Game and gallery never fetch this index.
import { driveLookup } from './registry-drive.js';
import { mergeChurches } from './church-inventory.js';
import { loadOutdoorInventory } from './outdoor-rows.js';
import visibleEntrances from './hospital-entrances.json';
import { retailRows } from './retail-rows.js';
import { loadRoadSurfaces } from './road-surfaces.js';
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
const modules = import.meta.glob(['./*-inventory.js', './fuel.json', './cafe-frontages.js', './bank-index.js', './bank-frontages.js', './park-amenities.js', './procedural-storefronts.js', './*-presence.js']);

async function hospitalInventory() {
  try {
    const { loadHospitals } = await import('./hospitals.js');
    return await loadHospitals();
  } catch { return null; }
}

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
  const [map,bridges,index,extra,bikes,pilot,parks,surfaces,hospitals] = await Promise.all([
    get(city+'map.json').then(r=>r.json()),
    get(new URL('./bridges.json',import.meta.url)).then(r=>r.json()),
    footprints(),
    optionalInventory(modules, { liveBixi }),
    cycling(),
    loadPilots(pilots),
    loadOutdoorInventory(modules),
    loadRoadSurfaces().catch(()=>null),
    hospitalInventory()
  ]);
  const retail = await retailRows(extra.inventory, modules);
  extra.notes.push(...parks.notes,...retail.notes);
  if (!surfaces) {
    extra.notes.push('Road surface records unavailable. Other categories are still available.');
    extra.unavailable.push('surface:');
  }
  if (!hospitals) {
    extra.unavailable.push('hospital:');
    extra.notes.push('Hospital inventory unavailable. Other categories remain searchable.');
  }
  extra.unavailable.push(...parks.unavailable);
  if (!bikes.cycles.length) extra.unavailable.push('cycle:');
  if (bikes.note) extra.notes.push(bikes.note);
  const data = assembleRegistry({
    hospitals:hospitals || [],
    visibleEntrances,
    surfaces, outdoorRows:parks.rows, cycles:bikes.cycles, cyclePresence:bikes.cyclePresence,
    entries:catalog(map.landmarks,PREVIEWS), map, stores:STOREFRONTS, bridges, buildings, outdoors, claims, index,
    inventory:retail.inventory, pilot:pilot.rows, unavailable:[...extra.unavailable,...pilot.unavailable], frontageIds:frontageIds ?? extra.frontageIds,
  });
  mergeChurches(data,map.labels);
  data.notes.push(...extra.notes,...pilot.notes);
  data.drive = driveLookup(map, import.meta.env.BASE_URL + (import.meta.env.DEV ? 'city.html' : ''));
  return data;
}
