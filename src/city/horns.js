import { HORNS, perspective, startHorn } from './horn-sound.js';

// Only the nearest driver directly blocked by the player gets a turn.
// One blast per obstruction, with a quiet interval even across driver changes.
export function createHornQueue() {
  let driver, waited = 0, cooldown = 0, sounded = false;
  return (traffic, listener, dt) => {
    cooldown = Math.max(0, cooldown - dt);
    let nearest, range = 20 ** 2;
    if (!listener.airborne && Math.abs(listener.speed) < 4) {
      for (const cars of [traffic.cars, traffic.tractors]) for (const c of cars) {
        if (c.airborne || !c.blockedByPlayer || c.state !== 'drive' || c.responding || Math.abs(c.speed) > 1) continue;
        const d = (c.x - listener.x) ** 2 + (c.z - listener.z) ** 2;
        if (d < range) { nearest = c; range = d; }
      }
    }
    if (nearest !== driver) { driver = nearest; waited = 0; }
    if (!driver) { sounded = false; return; }
    waited += dt;
    if (waited < 2 || cooldown || sounded) return;
    sounded = true;
    cooldown = 9;
    return driver;
  };
}

const centre = { level: 1, pan: 0 };
export function createHorns(params, audio, kinds) {
  let player, nearby, source, until, check = 0, pressed = false;
  let queue;
  function reset() {
    player?.release();
    nearby?.release();
    player = nearby = source = null;
    queue = null;
    pressed = false;
    check = 0;
  }
  window.addEventListener('blur', reset);
  window.addEventListener('pagehide', reset);
  document.addEventListener('visibilitychange', reset);

  function update(held, listener, traffic, dt) {
    const volume = params.hornVolume;
    if (held && !pressed && volume) audio.unlock();
    pressed = held;
    const { context } = audio;
    if (!volume || context?.state !== 'running') {
      if (queue) reset();
      return;
    }
    queue ??= createHornQueue();
    const now = context.currentTime;
    if (held) {
      if (!player) player = startHorn(context, 'player', volume);
      else player.sustain(volume, centre, now + .25);
    } else if (player) {
      player.release();
      player = null;
    }

    // Check at 10 Hz. No audio work for distant vehicles or ordinary queues.
    check += dt;
    if (check >= .1) {
      const c = queue(traffic, listener, check);
      check = 0;
      if (c && !nearby) {
        const name = kinds[c.kind].name;
        source = c;
        until = now + HORNS[name].duration;
        nearby = startHorn(context, name, volume, perspective(c, listener));
      }
    }
    if (nearby) {
      if (now >= until || source.state !== 'drive' || !source.blockedByPlayer) {
        nearby.release();
        nearby = source = null;
      } else nearby.sustain(volume, perspective(source, listener), Math.min(until, now + .25));
    }
  }
  return { update, reset };
}
