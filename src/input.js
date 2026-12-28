// Keyboard and gamepad, merged into one { throttle, brake, steer, drift, nitro }.
// Physical key codes, so WASD stays in place on AZERTY and other layouts.
const DRIVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);
const DEAD = 0.12;

export function createInput({ onPress, onDevice }) {
  const held = new Set();
  let device = 'keyboard';
  let padBefore = [];
  const use = (d) => { if (d !== device) { device = d; onDevice(d); } };

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (DRIVE.has(e.code)) { e.preventDefault(); held.add(e.code); use('keyboard'); }
    if (!e.repeat) onPress(e.code);
  });
  addEventListener('keyup', (e) => {
    held.delete(e.code);
    // macOS never sends keyup for a letter released while Cmd is down.
    if (e.key === 'Meta') held.clear();
  });
  addEventListener('blur', () => held.clear());
  document.addEventListener('visibilitychange', () => held.clear());

  const key = (...codes) => (codes.some((c) => held.has(c)) ? 1 : 0);

  return {
    read() {
      const out = {
        throttle: key('KeyW', 'ArrowUp'), brake: key('KeyS', 'ArrowDown'),
        steer: key('KeyA', 'ArrowLeft') - key('KeyD', 'ArrowRight'), drift: !!key('Space'), nitro: !!key('ShiftLeft', 'ShiftRight'),
      };
      const pad = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected && g.mapping === 'standard');
      if (!pad) { padBefore = []; return out; }
      const b = (i) => pad.buttons[i]?.value ?? 0;
      const x = pad.axes[0] ?? 0;
      const stick = Math.abs(x) < DEAD ? 0 : (Math.sign(x) * (Math.abs(x) - DEAD)) / (1 - DEAD);
      const steer = b(14) - b(15) || -stick;
      const drift = b(0) > 0.5 || b(5) > 0.5;
      const nitro = b(1) > 0.5 || b(4) > 0.5;
      if (steer || drift || nitro || b(7) > 0.05 || b(6) > 0.05) use('gamepad');
      if (b(3) > 0.5 && !padBefore[3]) onPress('KeyR');
      padBefore = pad.buttons.map((q) => q.pressed);
      return {
        throttle: Math.max(out.throttle, b(7)), brake: Math.max(out.brake, b(6)),
        steer: Math.max(-1, Math.min(1, out.steer + steer)), drift: out.drift || drift, nitro: out.nitro || nitro,
      };
    },
  };
}
