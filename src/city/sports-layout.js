export function layout({ sport, frame, id }) {
  if (id === 189081238 || id === 189081239) return 'diamond';
  if (!frame) return null;
  const [l, w] = frame;
  if (sport === 'tennis' && l >= 22 && l <= 26 && w >= 9 && w <= 13) return 'tennis';
  if (sport === 'pickleball' && l >= 12 && l <= 15 && w >= 5 && w <= 8) return 'pickleball';
  if (sport === 'soccer' && l >= 30 && l <= 120 && w >= 18 && w <= 90) return 'soccer';
  if (sport === 'basketball' && l >= 24 && l <= 32 && w >= 12 && w <= 18) return 'basketball';
  if (sport.endsWith('volleyball') && l >= 15 && l <= 19 && w >= 7 && w <= 10) return 'volleyball';
  return null;
}
