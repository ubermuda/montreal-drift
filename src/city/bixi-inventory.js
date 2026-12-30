// GBFS station_id remains the identity when a rack moves or closes for winter.
import { offline, readBixi, regularNetwork } from './bixi-feed.js';

const operator = 'https://bixi.com/en/open-data/';
const sources = [
  operator, offline.source + 'station_information.json', offline.source + 'station_status.json',
  'https://cdn.bixi.com/wp-content/uploads/2026/11/Communique_BIXI-a-l-annee_FR.pdf',
];
const contributors = [{ name:'BIXI Montréal', role:'Station coordinates and service data' }];

export async function loadBixi({ live = false } = {}) {
  const snapshot = live ? await readBixi() : offline;
  const sites = new Map(snapshot.stations.map(s => [s.id, s]));
  const archive = await regularNetwork().catch(() => ({ stations:[] }));
  const historic = new Set();
  for (const s of archive.stations) {
    if (!sites.has(s.id)) { sites.set(s.id,s); historic.add(s.id); }
  }
  const historical = [operator, archive.source, 'Bike-share data by CityBikes contributors and available from https://data.citybik.es'];
  return [...sites.values()].map(s => {
    const archived = historic.has(s.id);
    const placed = !archived && !!s.dock && s.active;
    const id = 'bixi:' + s.id;
    const observed = archived ? s.observed : snapshot.observed;
    const components = [{
      id: id + ':station', name: 'BIXI station', fidelity: 'Verified', confidence: 'Confirmed',
      evidence: [archived ? archive.source : sources[1], 'Operator station ' + s.id + ' observed ' + observed], contributors,
    }];
    if (placed) components.push({
      id: id + ':rack', name: 'Docks, kiosk and bicycles', fidelity: 'Procedural', confidence: 'Estimated',
      evidence: ['Estimated orientation, reduced dock count and terrain fit. See docs/bixi.md.'],
      contributors: [{ name:'OpenStreetMap contributors', role:'Street and building data (ODbL)' }],
    });
    return {
      id, name: s.name, category: 'BIXI', status: placed ? 'In game' : 'Site',
      presence: placed ? 'In game' : 'Absent', fidelity: placed ? 'Procedural' : 'Unknown',
      area: s.area, address: s.name, query: '', slug: '', owner: '', x: s.x, z: s.z,
      sources: archived ? historical : sources, contributors, components,
      provenance: {
        station_id: s.id, external_id: s.external_id, short_name: s.code || s.id, lat: s.lat, lon: s.lon,
        observed, reported: archived ? s.observed : new Date(s.reported * 1000).toISOString(),
        season: archived ? 'Regular season archive' : snapshot.season?.join(' to ') ?? 'Current GBFS network',
        active: !archived && s.active, capacity: s.capacity, mode: archived ? 'snapshot' : snapshot.mode,
        bikes: s.bikes, docks: s.docks, renting: !archived && s.renting, returning: !archived && s.returning,
        estimatedDock: s.dock ?? null, areaMethod: 'Nearest map label',
      },
    };
  });
}
