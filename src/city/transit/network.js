// Streetside pavilions, entrances in an existing façade, and off-island previews.
// The original hand-built stations keep their own folders and preview URLs.
import stations from './stations.json' with { type: 'json' };

export const transit = Object.entries(stations).flatMap(([key, station]) =>
  station.sites.map((site, i) => {
    const rem = station.lines.includes(0);
    const ordinal = i + (station.contribution ? 2 : 1);
    const suffix = site.label || (station.sites.length > 1 ? String(ordinal) : '');
    const slug = (rem ? key : 'station-' + key) + (ordinal === 1 ? '' : '-' + ordinal);
    const name = (rem ? 'REM · ' : 'Station ') + station.name + (suffix ? ' · ' + suffix : '');
    const info = { ...site, name, address: station.address, author: 'claude-force-one',
      sources: [station.source, station.reference, '© OpenStreetMap contributors (ODbL). Stylised elevations, door widths and roof details.'] };
    return { slug, info, load: async () => {
      const { drawStation } = await import('./pavilions.js');
      return kit => drawStation(kit, station, site);
    } };
  }));

// Only missing surface buildings need new collision walls. Coordinates are
// relative to each centre in the tile reader's units, never saved to map tiles.
export function addStationWalls(solids, unit) {
  for (const { info } of transit) {
    if (info.mode !== 'addition') continue;
    const c = Math.cos(info.turn), s = Math.sin(info.turn);
    const corners = info.outlines.flatMap(r => r.flatMap(([x,z]) => [(x*c+z*s)*unit, (z*c-x*s)*unit]));
    solids.addTile({ corners, ringSizes: info.outlines.map(r => r.length), props: [], streets: [] }, info.x, info.z);
  }
}
