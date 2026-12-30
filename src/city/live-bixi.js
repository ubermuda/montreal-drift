import { offline, readBixi } from './bixi-feed.js';

// The shared live-data panel owns the switch and status text. No timers or
// network requests while disabled. Refresh the nearest count at most 4 Hz.
export function createLiveBixi({ city, report = () => {}, scale = 1, read = readBixi }) {
  let data = offline, on = false, request, player, last = '', refresh = 0, scan = 0;
  function announce(message, state = data.mode) {
    const updatedAt = state === 'off' || state === 'loading' ? null : data.updatedAt;
    const key = message + updatedAt;
    if (key === last) return;
    last = key;
    report({ state, message, updatedAt });
  }
  function summary(near) {
    const prefix = data.mode === 'live' ? 'Live' : data.mode === 'cached' ? 'Cached' : 'Snapshot';
    const label = near ? near.name + ' · ' + (near.renting ? near.bikes + ' bikes' : 'rentals closed')
      + ' · ' + (near.returning ? near.docks + ' docks' : 'returns closed')
      : data.stations.length + ' stations';
    announce(prefix + ' · ' + label);
  }
  async function poll() {
    const current = request = new AbortController();
    let next;
    try { next = await read({ signal:current.signal }); }
    catch { next = offline; }
    if (request !== current) return;
    request = null;
    data = next;
    city.bixi.replace(data.stations, player);
    refresh = 60; scan = 0;
    summary();
  }
  return {
    setEnabled(value) {
      if (on === !!value) return;
      on = !!value;
      if (on) {
        announce('Checking BIXI availability', 'loading');
        return poll();
      }
      request?.abort();
      request = null;
      data = offline;
      city.bixi.replace(data.stations, player);
      announce('Off', 'off');
    },
    update(car, dt) {
      player = car;
      if (!on) return;
      refresh -= dt;
      if (refresh <= 0 && !request) void poll();
      scan -= dt;
      if (scan > 0) return;
      scan = 0.25;
      let best = 45, near;
      for (const s of data.stations) {
        const d = Math.hypot(car.x/scale-s.x,car.z/scale-s.z);
        if (d < best) { best = d; near = s; }
      }
      summary(near);
    },
  };
}
