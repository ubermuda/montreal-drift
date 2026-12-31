import { t, onLanguageChange } from '../i18n.js';
import './recovery.css';

// Only a player's explicit click can restart the game. Offer it once, with
// fewer pixels and no multisampling, never cycle through automatic reloads.
export function reducedGraphicsButton(query) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'graphics-retry';
  button.hidden = query.get('graphics') === 'low';
  const translate = () => { button.textContent = t('Restart with lighter graphics', 'Redémarrer en mode allégé'); };
  translate();
  onLanguageChange(translate);
  button.onclick = () => {
    if (button.disabled || button.hidden) return;
    button.disabled = true;
    const url = new URL(location.href);
    url.searchParams.set('graphics','low');
    const dots = Number(url.searchParams.get('dots'));
    url.searchParams.set('dots', String(dots > 0 ? Math.min(dots, .7) : .7));
    location.replace(url);
  };
  return button;
}

function pauseDialog(query) {
  const box = document.createElement('dialog');
  box.id = 'graphics-paused';
  box.setAttribute('aria-labelledby','graphics-title');
  box.setAttribute('aria-describedby','graphics-message');
  const title = document.createElement('h2');
  title.id = 'graphics-title';
  title.tabIndex = -1;
  title.autofocus = true;
  const message = document.createElement('p');
  message.id = 'graphics-message';
  message.setAttribute('role','status');
  const button = reducedGraphicsButton(query);
  box.append(title,message,button);
  document.body.append(box);
  box.oncancel = e => e.preventDefault();
  box.onkeydown = e => e.stopPropagation();
  let timeout;
  function fallback() {
    clearTimeout(timeout);
    message.textContent = t(
      'Close other graphics-heavy tabs. If the city stays blank, quit and reopen your browser completely. Check that hardware acceleration is enabled.',
      'Ferme les autres onglets qui utilisent beaucoup de ressources graphiques. Si la ville ne revient pas, quitte complètement ton navigateur, puis rouvre-le. Vérifie que l’accélération matérielle est activée.');
    button.hidden = query.get('graphics') === 'low';
  }
  return {
    loss() {
      title.textContent = t('Game paused', 'Jeu en pause');
      message.textContent = t('The browser lost its graphics connection. Waiting for the city to return…',
        'Le navigateur a perdu la connexion graphique. En attente du retour de la ville…');
      button.hidden = true;
      if (!box.open) box.showModal();
      clearTimeout(timeout);
      timeout = setTimeout(fallback, 8000);
    },
    fallback,
    recovered() { clearTimeout(timeout); box.close(); },
  };
}

// Register after Three.js, which rebuilds its WebGL resources first. The
// browser owns restoration. No polling, replacement canvases or retry loop.
export function bindRecovery(renderer, resize, query, onRestore) {
  const canvas = renderer.domElement;
  const notice = pauseDialog(query);
  let loop;
  let state = 'ready';
  function pause() {
    renderer.setAnimationLoop(null);
    loop?.pause(state !== 'ready');
  }
  function resume() {
    if (!loop || document.hidden || state === 'lost' || state === 'failed') return;
    try {
      resize();
      loop.resetClock?.();
      if (state === 'restoring') {
        // Keep the modal up until the original scene actually draws.
        loop.redraw();
        const gl = renderer.getContext();
        if (gl.isContextLost() || !gl.drawingBufferWidth || !gl.drawingBufferHeight ||
            !renderer.info.render.triangles) throw new Error('Empty WebGL frame');
        loop.resetClock?.();
        state = 'ready';
        notice.recovered();
        onRestore?.(true);
      }
      renderer.setAnimationLoop(loop.frame);
    } catch (error) {
      state = 'failed';
      console.warn('Could not restore graphics', error);
      notice.loss();
      notice.fallback();
      onRestore?.(false);
    }
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    state = 'lost';
    pause();
    notice.loss();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (state !== 'lost') return;
    state = 'restoring';
    resume();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else resume();
  });
  addEventListener('resize', () => { if (state === 'ready' && !document.hidden) resize(); });
  return {
    get paused() { return state !== 'ready' || document.hidden; },
    start(callbacks) {
      loop = callbacks;
      // A background tab can become visible while the city loads, before
      // it has a loop. Recheck the drawing buffer and clock on first start.
      if (state !== 'ready' || document.hidden) pause();
      resume();
    },
  };
}
