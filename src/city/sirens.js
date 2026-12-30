// Original electronic wails. One quiet voice, with a different sweep for
// each service. Distances are in game metres.
const sweeps = {
  police: [670, 1140, 1.25],
  ambulance: [560, 980, 0.65],
  fire: [360, 790, 2.8],
};

export function sirenTone(name, seconds, distance, volume) {
  const [low, high, period] = sweeps[name];
  const wave = 0.5 - 0.5 * Math.cos(seconds * 2 * Math.PI / period);
  const level = Math.min(1, Math.max(0, volume / 100));
  return { hz: low + wave * (high - low), gain: 0.045 * level * Math.max(0, 1 - distance / 145) ** 2 };
}

export function createSirens(params) {
  let context, gain, voice;
  function unlock() {
    if (!window.AudioContext || !params.sirenVolume) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Audio may be disabled by the browser. */ }
  }
  function silence() {
    if (!voice) return;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.015);
    voice.stop(now + 0.1);
    voice = null;
  }
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  window.addEventListener('blur', silence);
  window.addEventListener('pagehide', silence);
  document.addEventListener('visibilitychange', silence);

  return (unit, name, listener, running) => {
    if (!running || !unit?.responding || !params.sirenVolume || document.hidden || !document.hasFocus() ||
        context?.state !== 'running') return silence();
    const now = context.currentTime;
    const { hz, gain: level } = sirenTone(name, now, Math.hypot(unit.x - listener.x, unit.z - listener.z), params.sirenVolume);
    if (!level) return silence();
    if (!voice) {
      gain = context.createGain();
      gain.gain.value = 0;
      voice = context.createOscillator();
      voice.type = 'triangle';
      voice.frequency.value = hz;
      voice.connect(gain).connect(context.destination);
      voice.start();
    }
    voice.frequency.setTargetAtTime(hz, now, 0.025);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(level, now, 0.05);
    // Fade even if the main thread stalls or animation frames stop.
    gain.gain.setTargetAtTime(0, now + 0.2, 0.04);
  };
}
