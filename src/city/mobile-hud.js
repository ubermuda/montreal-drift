// Use actual road speed in either direction. A brief stop (including a
// forward/reverse change) shouldn't bring the menus back in mid-manoeuvre.
export function drivingState() {
  let moving = false, lastMotion = 0, showUntil = 0;
  return {
    reveal(time) { showUntil = time + 4; },
    compact(kmh, time, menuOpen) {
      if (Math.abs(kmh) >= (moving ? 1 : 2)) {
        moving = true;
        lastMotion = time;
      } else if (time - lastMotion >= .75) {
        moving = false;
        showUntil = 0;
      }
      if (menuOpen && moving) showUntil = time + 4;
      return moving && !menuOpen && time >= showUntil;
    },
  };
}

export function createMobileHud(view, overlayOpen) {
  const state = drivingState();
  const classes = document.body.classList;
  const nav = document.getElementById('drive-nav');
  let tap;
  // Accept a second finger on the road while a pedal is still held. Never
  // capture a pointer here or intercept events on the driving buttons.
  view.addEventListener('pointerdown', e => { tap = e; });
  view.addEventListener('pointercancel', () => { tap = null; });
  view.addEventListener('pointerup', e => {
    if (tap?.pointerId !== e.pointerId) return;
    if (classes.contains('driving') && e.timeStamp - tap.timeStamp < 500 &&
        Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 12) {
      state.reveal(performance.now() / 1000);
      classes.remove('driving');
    }
    tap = null;
  });
  return {
    update(kmh, time) {
      // Don't move a pressed nav button out from under a finger. Leave
      // keyboard focus alone on touch laptops and tablets.
      const open = overlayOpen() || (!classes.contains('driving') &&
        (nav.matches(':active') || nav.querySelector(':focus-visible')));
      classes.toggle('driving', state.compact(kmh, time, open));
    },
  };
}
