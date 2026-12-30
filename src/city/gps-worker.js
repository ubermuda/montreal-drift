// The GPS's searching and route finding, away from the drawing so that neither can cost a frame.
import { unpack, createRouter } from './route.js';
import { nearbyRoads } from './gps-view.js';
import { createSearch } from './places.js';
import { withHospitals } from './gps-hospitals.js';
import { businessSearch } from './gps-business.js';

// Fetch only the requested inventory, never the Compendium or scene models.
const modules = import.meta.glob(['./bank-index.js','./grocery-index.js','./cafe-index.js','./fuel-search.js']);
const loaders = {
  bank: async () => (await modules['./bank-index.js']()).loadBanks(),
  grocery: async () => (await modules['./grocery-index.js']()).loadGroceries(),
  cafe: async () => (await modules['./cafe-index.js']()).loadCafes(),
  fuel: async () => (await modules['./fuel-search.js']()).loadFuelSearch(),
};

let ready;
async function load(url, more = []) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} for ${url}`);
  const data = unpack(await r.json());
  data.places.push(...more);
  const places = await withHospitals(createSearch(data),data);
  return { search:businessSearch(places, data.places, loaders), route:createRouter(data), data };
}

onmessage = async ({ data: { id, load: url, more, search, route, roads } }) => {
  try {
    if (url) { ready = load(url, more); const { data } = await ready; postMessage({ id, result: { names: data.names, attribution: data.attribution } }); return; }
    const gps = await ready;
    if (roads) { postMessage({ id, result: nearbyRoads(gps.data, roads) }); return; }
    postMessage({ id, result: search ? await gps.search(search.query, search.x, search.z) : gps.route(route) });
  } catch (e) { postMessage({ id, error: String(e.message ?? e) }); }
};
