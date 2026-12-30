// © OpenStreetMap contributors, ODbL 1.0. Source snapshot and caveats in docs/rail-tracks.md.
function unpack(labels, [sourceId, part, name, operator, kind, service, usage, layer, bridgeType, tunnelType, deltas]) {
  const points = [];
  let x = 0, z = 0;
  for (let i = 0; i < deltas.length; i += 2) {
    x += deltas[i]; z += deltas[i + 1];
    points.push([x / 100, z / 100]);
  }
  return {
    id: 'osm-way-' + sourceId + (part ? '-' + part : ''), sourceId,
    name: labels[name], operator: labels[operator], kind, service, usage, layer, bridgeType, tunnelType,
    bridge: !!bridgeType && bridgeType !== 'no', tunnel: !!tunnelType && tunnelType !== 'no',
    points, sources: ['https://www.openstreetmap.org/way/' + sourceId],
  };
}

// Share the read-only network between the scene and Compendium. Map metres,
// +x east and +z south. Layer is relative ordering, never a height.
let pending;
export async function loadRailTracks() {
  pending ??= import('./rail-data.js')
    .then(({ labels, rows }) => rows.map(row => unpack(labels, row)))
    .catch(() => { pending = undefined; return []; });
  return pending;
}
