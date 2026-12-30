import { ArrowLeft, ArrowUp, Car, Map as MapIcon, MapPin, Minus, Navigation, Plus, RotateCw } from 'lucide';
import { iconMarkup } from '../icons.js';
import { createGpsMap } from './gps-map.js';

export function createPicker({ box, search, input, minimap, car, roads, resolveTeleport, teleport, cancelTeleport, go, close, arrived }) {
  const pane = document.createElement('section');
  pane.id = 'gps-picker'; pane.hidden = true;
  pane.innerHTML = `
    <div class="gps-bar">
      <button type="button" class="back">${iconMarkup(ArrowLeft)} Back</button><strong>Island map</strong>
      <button type="button" class="cancel">Cancel</button>
    </div>
    <div class="gps-chart">
      <canvas tabindex="0" aria-label="Island map" aria-describedby="gps-help"></canvas>
      <i aria-hidden="true"></i>
      <div class="gps-tools">
        <button type="button" aria-label="Zoom in">${iconMarkup(Plus, 19)}</button>
        <button type="button" aria-label="Zoom out">${iconMarkup(Minus, 19)}</button>
        <button type="button">${iconMarkup(MapIcon)} Island</button>
        <button type="button">${iconMarkup(Car)} Car</button>
      </div>
      <span class="gps-north">${iconMarkup(ArrowUp)} N</span>
    </div>
    <div class="gps-legend"><span>Car</span><span>Pick</span><span>Landing</span></div>
    <p id="gps-help">Tap to pick, drag to pan, scroll or pinch to zoom. Arrow keys pan, +/− zoom, Enter picks the centre.</p>
    <div class="gps-readout" role="status"><strong></strong><span></span></div>
    <div class="gps-actions">
      <button type="button" class="navigate">${iconMarkup(Navigation)} Navigate</button>
      <button type="button" class="retry" hidden>${iconMarkup(RotateCw)} Retry landing</button>
      <button type="button" class="confirm">${iconMarkup(MapPin)} Confirm teleport</button>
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
    status.textContent = error.message || 'Could not load that area. Try another point.';
  }
  navigate.onclick = () => { if (destination && !moving) go(destination); };
  async function select(point) {
    if (moving) return;
    const mine = ++revision;
    if (destination) cancelTeleport?.();
    const { x,z } = point;
    destination = { label:'Map pin', street:-1, ...point };
    retry.hidden = true; confirm.hidden = false;
    heading.textContent = point.label && point.label !== 'Map pin' ? point.label : 'Map pin · '+Math.round(x)+', '+Math.round(z)+' m';
    landing = null; confirm.disabled = true; navigate.disabled = false;
    status.textContent = 'Checking the landing…';
    map.mark(point,null,true);
    try {
      const result = await resolveTeleport({ x,z,name:point.label });
      if (mine !== revision) return;
      if (!Number.isFinite(result?.x) || !Number.isFinite(result?.z)) throw Error('No clear road nearby. Pick another point.');
      landing = result;
      const gap = result.distance ?? Math.hypot(result.x-x,result.z-z);
      const distance = gap < 1 ? 'Under 1 m' : Math.round(gap).toLocaleString('en-CA')+' m';
      status.textContent = gap ? 'Landing · '+distance+' from pick' : 'Landing at the selected point';
      map.mark(point,result,true); confirm.disabled = false;
    } catch (error) {
      if (mine === revision) failed(error);
    }
  }
  confirm.onclick = async () => {
    if (!landing || moving) return;
    const mine = revision;
    moving = true; status.textContent = 'Loading the landing area…';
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
      heading.textContent = 'Pick a destination';
      status.textContent = 'Check the landing before you teleport.';
      retry.hidden = true; confirm.hidden = false;
      confirm.disabled = navigate.disabled = true;
      map.open();
      if (place) select(place);
    },
    leave,
  };
}
