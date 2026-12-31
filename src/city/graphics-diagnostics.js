import { MonitorCog, Copy, Trash2, X } from 'lucide';
import { icon } from '../icons.js';
import { t, onLanguageChange } from '../i18n.js';
import { creationReason, environment, graphicsHistory } from './graphics-history.js';
import './graphics-diagnostics.css';

function reportDialog(history) {
  const get = id => document.getElementById(id);
  const dialog = get('graphics-report'), text = get('graphics-data'), status = get('graphics-status');
  const buttons = [];
  const label = () => {
    for (const button of buttons) button.replaceChildren(icon(MonitorCog), t('Graphics report','Rapport graphique'));
  };
  onLanguageChange(label);
  const refresh = () => {
    const entries = history.entries();
    for (const button of buttons) button.hidden = !entries.length;
    if (dialog.open) {
      text.value = JSON.stringify(entries.map(entry => ({...entry,time:new Date(entry.time).toISOString()})),null,2);
      status.textContent = '';
      get('graphics-expiry').hidden = history.temporary();
      get('graphics-temporary').hidden = !history.temporary();
      if (!entries.length) dialog.close();
    }
  };
  function addButton(anchor) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'graphics-review';
    button.setAttribute('aria-haspopup','dialog');
    button.onclick = () => {
      if (get('guide').matches(':popover-open')) get('guide').hidePopover();
      dialog.showModal();
      refresh();
    };
    anchor.after(button);
    buttons.push(button);
    label();
    refresh();
  }
  addButton(get('report'));
  addButton(get('intro'));
  dialog.onkeydown = event => event.stopPropagation();
  dialog.onclose = () => { text.value = ''; };
  get('graphics-close').append(icon(X));
  get('graphics-close').onclick = () => dialog.close();
  get('graphics-clear').prepend(icon(Trash2));
  get('graphics-clear').onclick = () => { history.clear(); refresh(); };
  get('graphics-copy').prepend(icon(Copy));
  get('graphics-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(text.value);
      status.textContent = t('Copied.', 'Rapport copié.');
    } catch {
      text.focus();
      text.select();
      status.textContent = t('Copy the selected text manually.', 'Copie le texte sélectionné manuellement.');
    }
  };
  addEventListener('storage', e => { if (!e.key || e.key.startsWith('drift-graphics-')) refresh(); });
  return {addButton,refresh,get open() { return dialog.open; }};
}

export function createGraphicsDiagnostics(canvas, low) {
  let storage;
  try { storage = localStorage; } catch { /* private browsing */ }
  const history = graphicsHistory(storage);
  const ui = reportDialog(history);
  let reason = 'unknown', lastLoss, renderer, tiles, viewMetres, gpsOpen, radioOpen;
  let resizeCount = 0, lossCount = 0;
  const frameMs = [];
  const system = { ...environment(navigator.userAgent), low,
    build:new URL(import.meta.url).pathname.split('/').pop() || 'dev' };
  if (import.meta.env.DEV) system.build = 'dev';
  addEventListener('resize', () => resizeCount++);
  canvas.addEventListener('webglcontextcreationerror', e => {
    if (reason === 'unknown') reason = creationReason(e.statusMessage);
  });
  function snapshot() {
    const info = renderer?.info;
    return { ...system, uptimeSec:performance.now()/1000, visible:!document.hidden, resizeCount, lossCount,
      viewportWidth:innerWidth, viewportHeight:innerHeight, canvasWidth:canvas.width, canvasHeight:canvas.height,
      dots:renderer?.getPixelRatio(), calls:info?.render.calls, triangles:info?.render.triangles,
      geometries:info?.memory.geometries, textures:info?.memory.textures, programs:info?.programs?.length,
      tiles, viewMetres, gpsOpen, radioOpen, frameMs };
  }
  // Register before renderer construction. Capture the previous frame before
  // Three.js resets its counters, even if the player immediately restarts.
  canvas.addEventListener('webglcontextlost', () => {
    lossCount++;
    lastLoss = history.loss(snapshot());
    ui.refresh();
  });
  return {
    get open() { return ui.open; },
    ready(r) {
      renderer = r;
      ui.addButton(document.querySelector('#graphics-paused .graphics-retry'));
      system.webgl = 2;
      try {
        const gl = r.getContext();
        system.antialias = gl.getContextAttributes()?.antialias;
        system.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        system.maxRenderbufferSize = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
      } catch { /* A lost context can already be unavailable. */ }
    },
    blocked() { history.blocked({...snapshot(),reason}); ui.refresh(); },
    restored(success) { history.restored(lastLoss,success); ui.refresh(); },
    sample(dt, loaded, view, gps, radio) {
      tiles = loaded; viewMetres = view; gpsOpen = gps; radioOpen = radio;
      if (dt > 0) frameMs.push(dt*1000);
      if (frameMs.length > 12) frameMs.shift();
    },
  };
}
