import { t, onLanguageChange } from '../i18n.js';
import { ChevronDown, ChevronUp, Smartphone, Wind } from 'lucide';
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
  const view = document.getElementById('view');
  const status = document.getElementById('touch-status');
  const toggle = document.getElementById('tilt');
  document.body.classList.add('touch');
  root.hidden = false;
  const held = new Map();
  const pedals = [
    ['drift', 'Drift', 'Déraper', Wind],
    ['brake', 'Brake', 'Freiner', ChevronDown],
    ['throttle', 'Gas', 'Accélérer', ChevronUp],
  ];
  let mode = 'drag', neutral = null, target = 0, turn = 0;
  let drag = null, dragStart = 0, distance = 0, timeout;
  function render() {
    for (const [action, en, fr, glyph] of pedals) {
      root.querySelector('[data-drive=' + action + ']').replaceChildren(icon(glyph, 22), t(en,fr));
    }
    const active = mode === 'tilt';
    const label = active ? t('Tilt on', 'Incliné') : t('Tilt', 'Incliner');
    toggle.replaceChildren(icon(Smartphone, 17), label);
    toggle.setAttribute('aria-pressed',String(active));
    toggle.disabled = mode === 'pending';
    status.textContent = mode === 'pending' ? t('Hold still…','Ne bouge pas…')
      : mode === 'denied' ? t('Drag instead.','Glisse plutôt.')
      : active ? '' : t('Drag to steer','Glisse pour tourner');
  }
  onLanguageChange(render);
  render();

  function sync() {
    for (const control of root.querySelectorAll('[data-drive]')) {
      const pressed = [...held.values()].includes(control.dataset.drive);
      control.classList.toggle('held', pressed);
    }
  }
  function clear() {
    held.clear(); drag = null; distance = target = turn = 0;
    sync();
  }
  function stop(next = 'drag') {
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
      // A pedal pressed before permission was granted may still own the
      // drag gesture. Keep accelerating or braking, but let tilt steer.
      if (held.has(drag)) { drag = null; distance = 0; }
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

  for (const pad of [view, ...root.querySelectorAll('[data-drive]')]) {
    pad.addEventListener('contextmenu', e => e.preventDefault());
    pad.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || blocked()) return;
      dismiss();
      pad.setPointerCapture(e.pointerId);
      if (pad !== view) { held.set(e.pointerId, pad.dataset.drive); sync(); }
      if (pad === view || (drag === null && mode !== 'tilt')) {
        drag = e.pointerId; dragStart = e.clientX; distance = 0;
      }
    });
    pad.addEventListener('pointermove', e => {
      if (drag === e.pointerId) distance = steering((dragStart - e.clientX) / 2.5);
    });
    const release = e => {
      if (drag === e.pointerId) { drag = null; distance = turn = 0; }
      if (held.delete(e.pointerId)) sync();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, release);
  }

  return {
    clear,
    apply(out, dt) {
      if (blocked()) {
        if (held.size || drag !== null || turn || target) clear();
        return out;
      }
      for (const action of held.values()) {
        if (action === 'drift') out.drift = true;
        else out[action] = 1;
      }
      // Device orientation may only fire on change. Keep a steady turn
      // until another reading, a neutral reset, or an explicit cancellation.
      // Only a deliberate swipe overrides tilt, never a resting finger.
      const aim = distance || target;
      turn += (aim - turn) * (1 - Math.exp(-dt / .055));
      if (Math.abs(turn) < .001) turn = 0;
      if (turn) out.steer = Math.max(-1, Math.min(1, out.steer + turn));
      return out;
    },
  };
}
