import { t } from '../i18n.js';
import { landingError } from './gps-text.js';

// Dedicated Compendium URLs never send a building centre to the raw pose loader.
export function destination(query) {
  const pair = query.get('drive')?.split(',');
  if (pair?.length !== 2 || pair.some(n => !n.trim() || !Number.isFinite(Number(n)))) return null;
  const [x,z] = pair.map(Number);
  if (!x && !z) return null;
  return { x, z, name:query.get('place')?.slice(0,160) || t('Map pin', 'Repère') };
}

export async function startDrive(query, jump, gps) {
  if (!query.has('drive')) {
    if (query.get('find')) gps.search(query.get('find').slice(0,200));
    return;
  }
  const point = destination(query);
  if (!point) return gps.notice(t('Invalid destination', 'Destination invalide'), t('Check the Compendium link.', 'Vérifie le lien du Compendium.'));
  gps.notice(t('Finding a safe start', 'Recherche d’un point de départ'), point.name, Infinity);
  try {
    const landing = await jump.resolveTeleport(point, { roadOnly:query.get('approach') === 'road', arrival:true });
    await jump.teleport(landing);
    gps.notice(point.name, landing.distance ? Math.ceil(landing.distance)+t(' m from the map pin', ' m du repère') : t('At the map pin', 'Au repère'));
  } catch (error) {
    gps.notice(t('Trip cancelled', 'Trajet annulé'), landingError(error));
  }
}
