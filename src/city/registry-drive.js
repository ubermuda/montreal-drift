// Build links only for the visible page and selected entry. The frozen tile
// centres include the streamed outer island even when those files aren't local.
export function driveLookup(map, root = '/') {
  const { tileSize:size, tiles } = map;
  const key = (x,z) => Math.floor(x/size)+'_'+Math.floor(-z/size);
  const coverage = new Set(tiles.map(t => key(t.x,t.z)));
  const xs = tiles.map(t => t.x), zs = tiles.map(t => t.z);
  const west = Math.min(...xs)-size/2, east = Math.max(...xs)+size/2;
  const north = Math.min(...zs)-size/2, south = Math.max(...zs)+size/2;
  return row => {
    const { x, z, status, presence, category, address, name } = row;
    if (category === 'Vehicles') return { label:'No fixed location' };
    if (status === 'Preview only' || presence === 'Preview only') return { label:'Preview only' };
    if (!Number.isFinite(x) || !Number.isFinite(z) || (!x && !z)) {
      const search = (address || name || '').trim();
      if (!search || /^x .*?, z /i.test(search)) return { label:'Location unknown' };
      return { label:'Find in GPS', href:root+'?'+new URLSearchParams({ find:search }),
        hint:'No map pin. Check GPS matches before choosing a destination.' };
    }
    const gap = !coverage.has(key(x,z));
    // GPS can approach a missing shoreline square from a neighbouring road.
    if (gap && (x < west || x >= east || z <= north || z > south ||
      !tiles.some(t => Math.hypot(Math.max(0,Math.abs(t.x-x)-size/2),Math.max(0,Math.abs(t.z-z)-size/2)) <= 3000))) {
      return { label:'Outside map' };
    }
    const query = new URLSearchParams({ drive:x+','+z, place:row.tenant || name });
    if (category === 'Railway tracks') query.set('approach','road');
    const hint = gap ? 'Outside mapped tiles. Try the nearest safe road within 3 km.'
      : category === 'Railway tracks' ? 'Start on a safe road near the track.'
      : presence === 'In game' ? 'Start at the map pin or a safe nearby road.'
      : 'Drive to the mapped area. The feature may be absent from the game.';
    return { label:'Drive there', href:root+'?'+query, hint };
  };
}
