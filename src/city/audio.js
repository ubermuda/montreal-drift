// One browser gesture unlocks the city mix. Each effect has its own mute.
export function createCityAudio(params) {
  let context;
  function unlock() {
    if (!window.AudioContext || !(params.sirenVolume || params.hornVolume)) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Audio may be disabled by the browser. */ }
  }
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  return { unlock, get context() { return context; } };
}
