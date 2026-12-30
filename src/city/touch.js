import { t, onLanguageChange } from '../i18n.js';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Smartphone, Wind } from 'lucide';
import { icon } from '../icons.js';

// Project gravity onto the screen's horizontal axis. The game's positive
// steering goes left. The device's axes stay fixed when the UI rotates.
export function tiltAngle(beta, gamma, rotation) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  const deg = Math.PI / 180;
  const right = Math.cos(beta * deg) * Math.sin(gamma * deg);
  const bottom = Math.sin(beta * deg);
  const roll = right * Math.cos(rotation * deg) + bottom * Math.sin(rotation * deg);
  return -Math.asin(Math.max(-1, Math.min(1, roll))) / deg;
}

export function steering(delta) {
  return Math.sign(delta) * Math.min(1, Math.max(0, (Math.abs(delta) - 3) / 21));
}

export function createTouchControls({ dismiss, blocked }) {
  const root = document.getElementById('touch-drive');
  const guide = document.getElementById('guide');
  const status = document.getElementById('touch-status');
  const toggle = document.getElementById('tilt');
  document.body.classList.add('touch');
  root.hidden = false;
  const held = new Map();
  const pads = Object.fromEntries([...root.querySelectorAll('[data-drive]')].map(el => [el.dataset.drive, el]));
  const pedals = [
    ['left', 'Steer left', 'Tourner à gauche', ArrowLeft],
    ['right', 'Steer right', 'Tourner à droite', ArrowRight],
    ['drift', 'Drift', 'Drift', Wind, 'Drift (déraper)'],
    ['brake', 'Brake', 'Frein', ChevronDown],
    ['throttle', 'Gas', 'Gaz', ChevronUp, 'Gaz (accélérer)'],
  ];
  let mode = 'buttons', neutral = null, target = 0, turn = 0;
  let timeout, notice;
  function render() {
    for (const [action, en, fr, glyph, accessibleFr = fr] of pedals) {
      const arrow = action === 'left' || action === 'right';
      pads[action].setAttribute('aria-label', t(en,accessibleFr));
      pads[action].replaceChildren(icon(glyph, arrow ? 27 : 22), arrow ? '' : t(en,fr));
    }
    const active = mode === 'tilt';
    const label = active ? t('Disable tilt steering', 'Désactiver l’inclinaison') : t('Enable tilt steering', 'Activer l’inclinaison');
    toggle.replaceChildren(icon(Smartphone, 17), label);
    toggle.setAttribute('aria-pressed',String(active));
    toggle.disabled = mode === 'pending';
    status.hidden = false;
    status.textContent = mode === 'pending' ? t('Hold still…','Garde l’appareil immobile…')
      : mode === 'denied' ? t('Tilt unavailable. Use the arrows.', 'Inclinaison indisponible. Utilise les flèches.')
      : active ? t('Tilt steering on', 'Inclinaison activée') : '';
    clearTimeout(notice);
    if (mode !== 'pending') notice = setTimeout(() => { status.hidden = true; }, 3000);
  }
  onLanguageChange(render);
  render();

  // Each finger owns its action until released. Gas can also hold Drift
  // so turning and drifting together only take two thumbs.
  function sync() {
    const pressed = new Set(held.values());
    if (pressed.has('gasDrift')) {
      pressed.add('throttle');
      pressed.add('drift');
    }
    for (const [action, pad] of Object.entries(pads)) pad.classList.toggle('held', pressed.has(action));
  }
  function clear() {
    held.clear(); target = turn = 0;
    sync();
  }
  function stop(next = 'buttons') {
    window.removeEventListener('deviceorientation', sample);
    clearTimeout(timeout);
    mode = next;
    neutral = null;
    clear();
    render();
  }
  function sample({beta, gamma}) {
    const angle = tiltAngle(beta, gamma, screen.orientation?.angle ?? window.orientation ?? 0);
    if (angle == null || document.hidden || blocked()) return;
    if (neutral === null) {
      neutral = angle;
      clearTimeout(timeout);
      mode = 'tilt';
      render();
    }
    target = steering(angle - neutral);
  }
  function waitForReading() {
    clearTimeout(timeout);
    timeout = setTimeout(() => stop('denied'), 2500);
  }
  toggle.onclick = async () => {
    dismiss();
    guide.hidePopover();
    if (blocked()) return;
    if (mode === 'tilt') return stop();
    const sensor = window.DeviceOrientationEvent;
    if (!sensor) return stop('denied');
    mode = 'pending';
    render();
    try {
      // iOS requires this call in the original tap handler.
      const granted = !sensor.requestPermission || await sensor.requestPermission() === 'granted';
      if (!granted) return stop('denied');
      window.addEventListener('deviceorientation', sample);
      waitForReading();
    } catch {
      stop('denied');
    }
  };

  function recalibrate() {
    clear();
    neutral = null;
  }
  document.addEventListener('beforetoggle', e => {
    if (e.newState === 'open') clear();
  }, true);
  document.getElementById('drive-nav').addEventListener('pointerdown', clear);
  window.addEventListener('blur', recalibrate);
  window.addEventListener('focus', recalibrate);
  window.addEventListener('pagehide', recalibrate);
  document.addEventListener('visibilitychange', recalibrate);
  function rotate() {
    recalibrate();
    // Wait for a new neutral position after rotation. Do not time out a
    // normal steady turn, since the sensor may only emit on change.
    if (mode === 'tilt') {
      mode = 'pending';
      render();
      waitForReading();
    }
  }
  if (screen.orientation?.addEventListener) screen.orientation.addEventListener('change', rotate);
  else window.addEventListener('orientationchange', rotate);

  for (const [action, pad] of Object.entries(pads)) {
    pad.addEventListener('contextmenu', e => e.preventDefault());
    pad.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || blocked()) return;
      dismiss();
      pad.setPointerCapture(e.pointerId);
      held.set(e.pointerId, action);
      sync();
    });
    const release = e => { if (held.delete(e.pointerId)) sync(); };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, release);
  }
  pads.throttle.addEventListener('pointermove', e => {
    const action = held.get(e.pointerId);
    if (!action) return;
    // Pointer capture keeps the gas pedal as the event target. Check
    // which pedal is actually under the thumb, ignoring gaps between them.
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drive]');
    if (over === pads.drift && action === 'throttle') held.set(e.pointerId, 'gasDrift');
    else if (over === pads.throttle && action === 'gasDrift') held.set(e.pointerId, 'throttle');
    else return;
    sync();
  });

  return {
    clear,
    apply(out, dt) {
      if (blocked()) {
        if (held.size || turn || target) clear();
        return out;
      }
      let left = false, right = false;
      for (const action of held.values()) {
        if (action === 'left') left = true;
        if (action === 'right') right = true;
        if (action === 'brake') out.brake = 1;
        if (action === 'throttle' || action === 'gasDrift') out.throttle = 1;
        if (action === 'drift' || action === 'gasDrift') out.drift = true;
      }
      // Keep filtering the last sensor reading under a manual override.
      turn += (target - turn) * (1 - Math.exp(-dt / .055));
      if (Math.abs(turn) < .001) turn = 0;
      const steer = left || right ? Number(left) - Number(right) : turn;
      if (steer) out.steer = Math.max(-1, Math.min(1, out.steer + steer));
      return out;
    },
  };
}
