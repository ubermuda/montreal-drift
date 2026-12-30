// Dedicated Compendium URLs never send a building centre to the raw pose loader.
export function destination(query) {
  const pair = query.get('drive')?.split(',');
  if (pair?.length !== 2 || pair.some(n => !n.trim() || !Number.isFinite(Number(n)))) return null;
  const [x,z] = pair.map(Number);
  if (!x && !z) return null;
  return { x, z, name:query.get('place')?.slice(0,160) || 'Map pin' };
}

export async function startDrive(query, jump, gps) {
  if (!query.has('drive')) {
    if (query.get('find')) gps.search(query.get('find').slice(0,200));
    return;
  }
  const point = destination(query);
  if (!point) return gps.notice('Invalid destination', 'Check the Compendium link.');
  gps.notice('Finding a safe start', point.name, Infinity);
  try {
    const landing = await jump.resolveTeleport(point, { roadOnly:query.get('approach') === 'road', arrival:true });
    await jump.teleport(landing);
    gps.notice(point.name, landing.distance ? Math.ceil(landing.distance)+' m from the map pin' : 'At the map pin');
  } catch (error) {
    gps.notice('Trip cancelled', error.message);
  }
}
