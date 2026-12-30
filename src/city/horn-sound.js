// Original, approximate horn voicings for the fictional fleet. Frequencies
// in Hz, relative pressure, and seconds for a traffic driver's short blast.
const horn = (reed, hz, level, duration) => ({ reed, hz, level, duration });
export const HORNS = {
  player:    horn('disc',   [396, 501], 1, .28),
  car:       horn('disc',   [410, 508], .91, .23),
  taxi:      horn('snail',  [440, 545], .98, .19),
  suv:       horn('snail',  [346, 431], 1, .32),
  van:       horn('disc',   [325, 389], 1.03, .34),
  bus:       horn('air',    [181, 225], 1.28, .49),
  plow:      horn('air',    [152, 201], 1.34, .44),
  garbage:   horn('air',    [129, 171], 1.38, .53),
  tractor:   horn('disc',   [367], .86, .26),
  police:    horn('buzzer', [483, 506], 1.1, .26),
  ambulance: horn('buzzer', [371, 388], 1.18, .36),
  fire:      horn('air',    [116, 148], 1.5, .58),
  hatchback: horn('disc',   [574], .78, .18),
  wagon:     horn('snail',  [385, 469], .93, .27),
  minivan:   horn('disc',   [362, 452], .96, .3),
  pickup:    horn('snail',  [279, 348], 1.09, .37),
  crossover: horn('snail',  [374, 458], .97, .29),
  delivery:  horn('disc',   [308, 378], 1.04, .33),
};

// Harmonic pressure spectra. The air horns build more slowly and put most
// energy in the upper partials so their low register carries on small speakers.
const partials = {
  disc:   [0, .87, .37, .67, .19, .34, .06, .11, .04],
  snail:  [0, 1, .81, .26, .4, .14, .19, .04, .07],
  buzzer: [0, .56, .15, .94, .09, .61, .04, .31, .04, .13],
  air:    [0, .28, .45, .77, 1, .75, .6, .35, .41, .19, .1, .09, .11],
};

export function perspective(source, listener) {
  const x = source.x - listener.x, z = source.z - listener.z;
  const d = Math.hypot(x, z);
  const yaw = listener.heading + listener.slide;
  const right = (x * Math.cos(yaw) - z * Math.sin(yaw)) / Math.max(1, d);
  const front = -(x * Math.sin(yaw) + z * Math.cos(yaw)) / Math.max(1, d);
  return { pan: .85 * right, level: (.85 + .15 * front) * Math.max(0, 1 - d / 65) ** 2 };
}

export function hornPressure(name, volume) {
  const { reed, hz, level } = HORNS[name];
  return (reed === 'air' ? .23 : .16) * level * (volume / 100) / Math.sqrt(hz.length);
}

const waves = new WeakMap();
function wave(context, reed) {
  if (!waves.has(context)) waves.set(context, {});
  const bank = waves.get(context);
  const spectrum = partials[reed];
  return bank[reed] ??= context.createPeriodicWave(new Float32Array(spectrum.length), Float32Array.from(spectrum));
}

// The audio clock owns the attack, pitch settling, release and safety timeout.
// Refreshing a held horn moves its timeout forward without retriggering it.
export function startHorn(context, name, volume, position = { level: 1, pan: 0 }) {
  const { reed, hz } = HORNS[name];
  const air = reed === 'air';
  const start = context.currentTime;
  const gain = context.createGain();
  const pan = context.createStereoPanner();
  gain.connect(pan).connect(context.destination);
  gain.gain.value = 0;
  pan.pan.value = position.pan;
  const drivers = hz.map((frequency, i) => {
    const osc = context.createOscillator();
    osc.setPeriodicWave(wave(context, reed));
    const at = start + i * (air ? .018 : .005);
    osc.frequency.setValueAtTime(frequency * (air ? .86 : .96), at);
    osc.frequency.setTargetAtTime(frequency, at, air ? .029 : .008);
    osc.connect(gain);
    osc.start(at);
    return osc;
  });
  function end(at) {
    gain.gain.cancelScheduledValues(at);
    gain.gain.setTargetAtTime(0, at, air ? .032 : .015);
    for (const osc of drivers) osc.stop(at + (air ? .19 : .09));
  }
  function sustain(volume, position, until) {
    const now = context.currentTime;
    const target = hornPressure(name, volume) * position.level;
    pan.pan.setTargetAtTime(position.pan, now, .02);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(target, now, air ? .025 : .008);
    end(until);
  }
  sustain(volume, position, start + .25);
  return { sustain, release: () => end(context.currentTime) };
}
