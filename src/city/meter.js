import { t, isFrench } from '../i18n.js';
// The Heat meter: a bar of pixel blocks with its name, and a word above it for every near miss.
import { pixelText } from './pixeltext.js';

const BLOCKS = 20; const DOT = 3; const WIDE = BLOCKS * 3 + 3; const TALL = 7;
const RAMP = ['#8a5bd0', '#c4508f', '#ff6a4a', '#ff9a3c', '#ffd45a'];

export function createMeter(root) {
  const word = document.createElement('div'); const name = document.createElement('div'); const bar = document.createElement('canvas');
  word.className = 'word'; root.replaceChildren(word, name, bar); bar.width = WIDE; bar.height = TALL; bar.style.width = `${WIDE * DOT}px`; bar.style.height = `${TALL * DOT}px`;
  root.setAttribute('role', 'img'); const g = bar.getContext('2d'); const label = pixelText(name, 2); const say = pixelText(word, 4, '#ffd45a'); let was = ''; let shown = 0; let from = 0; let fresh = 0; // blocks from `from` up were just earned, and blink white until `fresh`
  return {
    /** level 0..1. Only draws when something visible changed. */
    update(level, burning, time, nitro = false) {
      const lit = Math.min(BLOCKS, Math.ceil(level * BLOCKS - 0.001)); if (fresh < 0) { fresh = time + 0.9; from = shown; } shown = lit; const flash = time < fresh && Math.floor(time * 10) % 2 === 0;
      const blink = (burning || nitro) && Math.floor(time * 8) % 2; const now = `${lit} ${burning} ${blink} ${nitro} ${flash} ${isFrench()}`; if (now === was) return; was = now;
      root.classList.toggle('cold', !burning && lit === 0); root.setAttribute('aria-label', burning ? t('On fire','En feu') : `${t('Heat','Chaleur')} ${lit * 5}%`); label(nitro ? 'Nitro' : burning ? t('On fire','En feu') : t('Heat','Chaleur'));
      g.fillStyle = '#ffeccb'; g.fillRect(0, 0, WIDE, TALL); g.fillStyle = '#1d1740'; g.fillRect(1, 1, WIDE - 2, TALL - 2);
      for (let i = 0; i < lit; i++) { g.fillStyle = flash && i >= from ? '#ffffff' : nitro ? (i + blink) % 2 ? '#5fd8ff' : '#e6fbff' : burning ? RAMP[(i + blink) % 2 ? 3 : 4] : RAMP[Math.floor((i / BLOCKS) * RAMP.length)]; g.fillRect(2 + i * 3, 2, 2, TALL - 4); }
    },
    tell(event) {
      if (event.kind === 'out') return;
      const prize = event.gain ? ` +${Math.max(1, Math.round(event.gain * 100))}%` : event.burning ? (event.time < 0.1 ? t(' Full',' Max') : ` +${event.time.toFixed(1)} s`) : '';
      say(event.kind === 'fire' ? t('On fire','En feu') : event.kind === 'graze' ? t('Touched','Contact') : `${event.kind === 'thread' ? t('Threaded','Entre deux') : event.close > 0.7 ? t('So close','De justesse') : t('Near miss','Frôlé')}${event.streak > 1 ? ` X${event.streak}` : ''}${prize}`);
      word.getAnimations().forEach((a) => a.cancel());
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (event.gain || event.time > 0.05) { fresh = -1; if (!calm) bar.animate([{ transform: 'scale(1.18, 1.7)' }, { transform: 'none' }], { duration: 350, easing: 'ease-out' }); }
      word.animate([{ opacity: 1, transform: calm ? 'none' : 'scale(1.35)' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'none', offset: 0.7 }, { opacity: 0, transform: 'none' }], { duration: 1300, fill: 'forwards' });
    },
    clear() { fresh = shown = from = 0; word.getAnimations().forEach((a) => a.cancel()); say(' '); },
  };
}
