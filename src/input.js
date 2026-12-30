// Keyboard and gamepad, merged into one { throttle, brake, steer, drift, nitro, horn }.
// Physical key codes, so WASD stays in place on AZERTY and other layouts.
const DRIVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);
const DEAD = 0.12;

export function createInput({ onPress, onDevice }) {
  const held = new Set();
  let device = 'keyboard';
  let padBefore = [];
  let tap = false, padLocked = false;
  function cancelHorn() {
    held.delete('KeyH');
    tap = false;
    padLocked = true;
  }
  function clear() { held.clear(); cancelHorn(); }
  const use = (d) => { if (d !== device) { device = d; onDevice(d); } };

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyH' && !e.repeat && !e.isComposing) {
      held.add(e.code);
      tap = true; // retain a short press between two animation frames
      use('keyboard');
    }
    if (DRIVE.has(e.code)) { e.preventDefault(); held.add(e.code); use('keyboard'); }
    if (!e.repeat) onPress(e.code);
  });
  addEventListener('keyup', (e) => {
    held.delete(e.code);
    // macOS never sends keyup for a letter released while Cmd is down.
    if (e.key === 'Meta') clear();
  });
  addEventListener('blur', clear);
  addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', clear);

  const key = (...codes) => (codes.some((c) => held.has(c)) ? 1 : 0);

  return {
    clear, cancelHorn,
    read() {
      const out = {
        horn: tap || held.has('KeyH'),
        throttle: key('KeyW', 'ArrowUp'), brake: key('KeyS', 'ArrowDown'),
        steer: key('KeyA', 'ArrowLeft') - key('KeyD', 'ArrowRight'), drift: !!key('Space'), nitro: !!key('ShiftLeft', 'ShiftRight'),
      };
      tap = false;
      const pad = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected && g.mapping === 'standard');
      if (!pad) { padLocked = false; padBefore = []; return out; }
      const b = (i) => pad.buttons[i]?.value ?? 0;
      const x = pad.axes[0] ?? 0;
      const stick = Math.abs(x) < DEAD ? 0 : (Math.sign(x) * (Math.abs(x) - DEAD)) / (1 - DEAD);
      const steer = b(14) - b(15) || -stick;
      const drift = b(0) > 0.5 || b(5) > 0.5;
      const nitro = b(1) > 0.5 || b(4) > 0.5;
      if (b(2) <= 0.5) padLocked = false;
      const horn = !padLocked && b(2) > 0.5;
      if (horn || steer || drift || nitro || b(7) > 0.05 || b(6) > 0.05) use('gamepad');
      if (b(3) > 0.5 && !padBefore[3]) { onPress('KeyR'); out.horn = false; }
      padBefore = pad.buttons.map((q) => q.pressed);
      return {
        horn: out.horn || (horn && !padLocked),
        throttle: Math.max(out.throttle, b(7)), brake: Math.max(out.brake, b(6)),
        steer: Math.max(-1, Math.min(1, out.steer + steer)), drift: out.drift || drift, nitro: out.nitro || nitro,
      };
    },
  };
}
