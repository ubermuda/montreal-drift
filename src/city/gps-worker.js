// The GPS's searching and route finding, away from the drawing so that neither can cost a frame.
import { unpack, createRouter } from './route.js';
import { createSearch } from './places.js';

let ready;
const load = async (url, more = []) => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} for ${url}`); const data = unpack(await r.json()); data.places.push(...more); return { search: createSearch(data), route: createRouter(data), data }; };

onmessage = async ({ data: { id, load: url, more, search, route } }) => {
  try {
    if (url) { ready = load(url, more); const { data } = await ready; postMessage({ id, result: { names: data.names, attribution: data.attribution } }); return; }
    const gps = await ready; postMessage({ id, result: search ? gps.search(search.query, search.x, search.z) : gps.route(route) });
  } catch (e) { postMessage({ id, error: String(e.message ?? e) }); }
};
