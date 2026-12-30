// A mapped track on another level has no vertical profile in this extract.
export function surfaceTrack(row) {
  return !row.bridge && !row.tunnel && Number(row.layer ?? 0) === 0;
}

export function railPresence(row) {
  return surfaceTrack(row) ? 'In game' : 'Unknown';
}
