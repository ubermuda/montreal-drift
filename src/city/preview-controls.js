// Operate the same camera with a mouse, the keyboard or two fingers.
export function previewControls(view, at, initialDistance, keep, street) {
  const pointers = new Map();
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  function zoom(factor) {
    at.far = clamp(at.far * factor, 6, Math.max(260, initialDistance * 1.4));
  }
  function rotate(dx, dy) {
    at.turn += dx * 0.006;
    at.tilt = clamp(at.tilt + dy * 0.005, 0.02, 1.45);
  }
  function distance() {
    const [a, b] = pointers.values();
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
  }
  view.onpointerdown = e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  view.onpointerup = view.onpointercancel = view.onlostpointercapture = e => {
    if (pointers.delete(e.pointerId)) keep();
  };
  view.onpointermove = e => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const pinch = pointers.size === 2;
    const span = pinch && distance();
    pointers.set(e.pointerId, e);
    if (!pinch) rotate(e.clientX - last.clientX, e.clientY - last.clientY);
    else if (!street()) zoom(span / distance());
  };
  view.addEventListener('wheel', e => {
    if (street() || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.001));
    keep();
  }, { passive: false });
  view.onkeydown = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft': rotate(-20, 0); break;
      case 'ArrowRight': rotate(20, 0); break;
      case 'ArrowUp': rotate(0, 15); break;
      case 'ArrowDown': rotate(0, -15); break;
      case '=': case '+': if (!street()) zoom(0.9); break;
      case '-': if (!street()) zoom(1 / 0.9); break;
      default: return;
    }
    e.preventDefault();
    keep();
  };
}
