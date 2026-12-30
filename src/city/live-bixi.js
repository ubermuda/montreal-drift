import { offline, readBixi } from './bixi-feed.js';

// The shared live-data panel owns the switch and status text. No timers or
// network requests while disabled. Refresh the nearest count at most 4 Hz.
export function createLiveBixi({ city, report = () => {}, scale = 1, read = readBixi }) {
  let data = offline, on = false, request, last = '', refresh = 0, scan = 0;
  function announce(message, state = data.mode) {
    if (message === last) return;
    last = message;
    report({ state, message, updatedAt:data.updatedAt });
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
    const next = await read({ signal:current.signal });
    if (request !== current) return;
    request = null;
    data = next;
    city.bixi.replace(data.stations);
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
      city.bixi.replace(data.stations);
      announce('Off', 'off');
    },
    update(car, dt) {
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
