import { toWorld } from './plain.js';

// Face the selected door. Freestanding models face local +x, including
// L'Anneau where the map deliberately has no building footprint.
export function driveURL(info, index = 0) {
  if (info.mode === 'isolated') return null;
  const front = Math.max(0, ...info.outlines[0].map(p => p[0]));
  const [a,b,nx,nz] = info.doors?.[index] ?? [front,0,1,0];
  const [x,z] = toWorld(info, [a+nx*14,b+nz*14]);
  const heading = info.turn + Math.atan2(nx,nz);
  return `${import.meta.env.BASE_URL}${import.meta.env.DEV ? 'city.html' : ''}?x=${x.toFixed(1)}&z=${z.toFixed(1)}&heading=${heading.toFixed(3)}`;
}
