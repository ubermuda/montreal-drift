import { createConditions, montrealTime } from './conditions.js';

export function statusText({ message, updatedAt }, now) {
  if (!Number.isFinite(updatedAt)) return message;
  const minutes = Math.floor((now - updatedAt) / 60000);
  const age = minutes < 0 ? 'future timestamp' : minutes < 1 ? 'just now' : minutes + ' min ago';
  return `${message} · ${montrealTime(updatedAt)} (${age})`;
}

// Keep optional feeds and their assets out of the startup path. A disabled layer can be re-used on its next opt-in.
export function optionalLayer(key, load, context, report) {
  let enabled = false, layer, loading = false, failed = false;
  const status = value => { if (enabled && !failed) report(key, value); };
  function unavailable() {
    if (!enabled || failed) return;
    failed = true;
    try { layer?.setEnabled(false); } catch { /* an optional layer must not stop the game */ }
    report(key, { message: 'Unavailable · Using default simulation' });
  }
  async function start() {
    if (loading) return;
    if (!layer) {
      loading = true;
      status({ message: 'Loading…' });
      try {
        const create = await load();
        if (!enabled) return;
        layer = create({ ...context, report: status });
      } finally { loading = false; }
    }
    await layer.setEnabled(true);
  }
  return (car, dt) => {
    const on = !!context.params[key];
    if (!on && !enabled) return;
    if (on !== enabled) {
      enabled = on; failed = false;
      if (on) start().catch(unavailable);
      else {
        report(key, null);
        layer?.setEnabled(false);
      }
    }
    if (on && !failed) {
      try { layer?.update(car, dt); } catch { unavailable(); }
    }
  };
}

export function createLiveSettings(context, panel, setConditions) {
  const { params } = context;
  const statuses = new Map();
  function report(key, status) {
    if (status) statuses.set(key, status);
    else statuses.delete(key);
    panel.status(key, status ? statusText(status, Date.now()) : '');
  }
  const { season } = context;
  let previous = null;
  const conditions = createConditions((sun, sample) => {
    setConditions(sun, sample);
    if (sample?.at !== previous?.at || sample?.temp !== previous?.temp || sample?.condition !== previous?.condition) {
      season.setWeather(sample);
      previous = sample;
    }
    if (sample) return `${season.road} · estimated grip ×${season.gripMultiplier.toFixed(2)}`;
  }, report);
  const layers = [
    optionalLayer('liveTraffic', async () => (await import('./live-traffic.js')).createLiveTraffic, context, report),
    optionalLayer('liveBuses', async () => (await import('./live-buses.js')).createLiveBuses, context, report),
    optionalLayer('liveBixi', async () => (await import('./live-bixi.js')).createLiveBixi, context, report),
    optionalLayer('liveAircraft', async () => (await import('./live-aircraft.js')).createLiveAircraft, context, report),
  ];
  let next = 0;
  return (car, dt) => {
    conditions(params);
    season.update(car, dt);
    for (const update of layers) update(car, dt);
    if (statuses.size && Date.now() >= next) {
      const now = Date.now(); next = now + 15000;
      for (const [key, status] of statuses) panel.status(key, statusText(status, now));
    }
  };
}
