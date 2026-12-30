// The offline path needs no renderer or network. A station's public number
// (short_name) and its photographed or estimated location are not its ID.
import { offline, readBixi } from './bixi-feed.js';

const sources = [
  'https://bixi.com/en/open-data/',
  offline.source + 'station_information.json',
  offline.source + 'station_status.json',
  'https://cdn.bixi.com/wp-content/uploads/2026/11/Communique_BIXI-a-l-annee_FR.pdf',
];
const contributors = [{ name: 'BIXI Montréal', role: 'Station coordinates and winter service data' }];

export async function loadBixi({ live = false } = {}) {
  const snapshot = live ? await readBixi() : offline;
  return snapshot.stations.map(s => {
    const placed = !!s.dock && s.active;
    const id = 'bixi:' + s.id;
    const components = [{
      id: id + ':station', name: 'BIXI station', fidelity: 'Verified', confidence: 'Confirmed',
      evidence: [sources[1], sources[2], 'GBFS station ' + s.id + ' observed ' + snapshot.observed], contributors,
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
      sources, contributors, components,
      provenance: {
        station_id: s.id, external_id: s.external_id, short_name: s.code, lat: s.lat, lon: s.lon,
        observed: snapshot.observed, reported: new Date(s.reported * 1000).toISOString(),
        season: snapshot.season?.join(' to ') ?? 'Current GBFS network', active: s.active, capacity: s.capacity,
        mode: snapshot.mode, bikes: s.bikes, docks: s.docks, renting: s.renting, returning: s.returning,
        estimatedDock: s.dock ?? null, areaMethod: 'Nearest map label',
      },
    };
  });
}
