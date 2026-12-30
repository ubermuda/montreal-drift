import { t } from '../i18n.js';
import { ArrowLeft, ArrowUp, Car, Map as MapIcon, MapPin, Minus, Navigation, Plus, RotateCw } from 'lucide';
import { iconMarkup } from '../icons.js';
import { landingError } from './gps-text.js';
import { createGpsMap } from './gps-map.js';

export function createPicker({ box, search, input, minimap, car, roads, resolveTeleport, teleport, cancelTeleport, go, close, arrived }) {
  const pane = document.createElement('section');
  pane.id = 'gps-picker'; pane.hidden = true;
  pane.innerHTML = `
    <div class="gps-bar">
      <button type="button" class="back" data-fr=" Retour">${iconMarkup(ArrowLeft)} Back</button><strong data-fr="Carte de l’île">Island map</strong>
      <button type="button" class="cancel" data-fr="Annuler">Cancel</button>
    </div>
    <div class="gps-chart">
      <canvas tabindex="0" aria-label="Island map" data-fr-aria-label="Carte de l’île" aria-describedby="gps-help"></canvas>
      <i aria-hidden="true"></i>
      <div class="gps-tools">
        <button type="button" aria-label="Zoom in" data-fr-aria-label="Agrandir">${iconMarkup(Plus, 19)}</button>
        <button type="button" aria-label="Zoom out" data-fr-aria-label="Réduire">${iconMarkup(Minus, 19)}</button>
        <button type="button" data-fr=" Île">${iconMarkup(MapIcon)} Island</button>
        <button type="button" data-fr=" Voiture">${iconMarkup(Car)} Car</button>
      </div>
      <span class="gps-north">${iconMarkup(ArrowUp)} N</span>
    </div>
    <div class="gps-legend"><span data-fr="Voiture">Car</span><span data-fr="Sélection">Pick</span><span data-fr="Arrivée">Landing</span></div>
    <p id="gps-help" data-fr="Touche la carte pour choisir un point. Glisse pour la déplacer, utilise la molette ou pince pour zoomer. Au clavier, déplace la carte avec les flèches, zoome avec +/− et appuie sur Entrée pour choisir le centre.">Tap to pick, drag to pan, scroll or pinch to zoom. Arrow keys pan, +/− zoom, Enter picks the centre.</p>
    <div class="gps-readout" role="status"><strong></strong><span></span></div>
    <div class="gps-actions">
      <button type="button" class="navigate" data-fr=" Itinéraire">${iconMarkup(Navigation)} Navigate</button>
      <button type="button" class="retry" data-fr=" Réessayer" hidden>${iconMarkup(RotateCw)} Retry landing</button>
      <button type="button" class="confirm" data-fr=" Se téléporter">${iconMarkup(MapPin)} Confirm teleport</button>
    </div>`;
  box.append(pane);
  const find = selector => pane.querySelector(selector);
  const canvas = find('canvas'), heading = find('.gps-readout strong'), status = find('.gps-readout span');
  const navigate = find('.navigate'), confirm = find('.confirm');
  const back = find('.back'), cancel = find('.cancel'), retry = find('.retry');
  const map = createGpsMap(canvas,minimap,car,roads,select);
  const [plus,minus,island,locate] = pane.querySelectorAll('.gps-tools button');
  plus.onclick = () => map.zoom(2); minus.onclick = () => map.zoom(.5);
  island.onclick = map.home; locate.onclick = map.locate;
  let revision = 0, destination, landing, moving = false;
  function leave() {
    if (moving && !cancelTeleport) return;
    revision++;
    if (destination) cancelTeleport?.();
    moving = false; back.disabled = cancel.disabled = false;
    destination = landing = null;
    map.close(); pane.hidden = true; search.hidden = false; box.classList.remove('picking');
  }
  back.onclick = () => { leave(); input.focus(); };
  cancel.onclick = close;
  retry.onclick = () => { canvas.focus({preventScroll:true}); select(destination); };
  function failed(error) {
    landing = null; confirm.hidden = true; retry.hidden = false;
    status.textContent = landingError(error);
  }
  navigate.onclick = () => { if (destination && !moving) go(destination); };
  async function select(point) {
    if (moving) return;
    const mine = ++revision;
    if (destination) cancelTeleport?.();
    const { x,z } = point;
    const pin = t('Map pin', 'Repère');
    destination = { label:pin, street:-1, ...point };
    retry.hidden = true; confirm.hidden = false;
    heading.textContent = point.label && point.label !== pin ? point.label : pin+' · '+Math.round(x)+', '+Math.round(z)+' m';
    landing = null; confirm.disabled = true; navigate.disabled = false;
    status.textContent = t('Checking the landing…', 'Vérification du point d’arrivée…');
    map.mark(point,null,true);
    try {
      const result = await resolveTeleport({ x,z,name:point.label });
      if (mine !== revision) return;
      if (!Number.isFinite(result?.x) || !Number.isFinite(result?.z)) throw Error('No clear road nearby. Pick another point.');
      landing = result;
      const gap = result.distance ?? Math.hypot(result.x-x,result.z-z);
      const distance = gap < 1 ? t('Under 1 m', 'Moins de 1 m') : Math.round(gap).toLocaleString(t('en-CA', 'fr-CA'))+' m';
      status.textContent = gap ? t('Landing · ', 'Arrivée · ')+distance+t(' from pick', ' du point choisi') : t('Landing at the selected point', 'Arrivée au point choisi');
      map.mark(point,result,true); confirm.disabled = false;
    } catch (error) {
      if (mine === revision) failed(error);
    }
  }
  confirm.onclick = async () => {
    if (!landing || moving) return;
    const mine = revision;
    moving = true; status.textContent = t('Loading the landing area…', 'Chargement de la destination…');
    back.disabled = confirm.disabled = navigate.disabled = true;
    cancel.disabled = !cancelTeleport;
    if (cancelTeleport) cancel.focus({preventScroll:true});
    try {
      await teleport(landing);
      if (mine !== revision) return;
      destination = null; moving = false; arrived();
    } catch (error) {
      if (mine !== revision) return;
      moving = false; failed(error);
      map.mark(destination,null,false); canvas.focus();
    } finally {
      if (mine === revision) back.disabled = cancel.disabled = navigate.disabled = false;
    }
  };
  return {
    get moving() { return moving; },
    open(place) {
      search.hidden = true; pane.hidden = false; box.classList.add('picking');
      heading.textContent = t('Pick a destination', 'Choisis une destination');
      status.textContent = t('Check the landing before you teleport.', 'Vérifie le point d’arrivée avant de te téléporter.');
      retry.hidden = true; confirm.hidden = false;
      confirm.disabled = navigate.disabled = true;
      map.open();
      if (place) select(place);
    },
    leave,
  };
}
