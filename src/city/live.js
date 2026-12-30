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
  const status = value => { if (enabled) report(key, value); };
  function unavailable() {
    failed = true;
    status({ message: 'Unavailable · Using default simulation' });
  }
  async function start() {
    loading = true;
    status({ message: 'Loading…' });
    try {
      const create = await load();
      if (!enabled) return;
      layer = create({ ...context, report: status });
      await layer.setEnabled(true);
    } catch { unavailable(); }
    finally { loading = false; }
  }
  return (car, dt) => {
    const on = !!context.params[key];
    if (!on && !enabled) return;
    try {
      if (on !== enabled) {
        enabled = on; failed = false;
        if (!on) report(key, null);
        if (layer) layer.setEnabled(on);
        else if (on && !loading) start();
      }
      if (on && !failed) layer?.update(car, dt);
    } catch {
      try { layer?.setEnabled(false); } catch { /* keep the game running */ }
      unavailable();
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
  const conditions = createConditions(setConditions, report);
  let next = 0;
  return (car, dt) => {
    conditions(params);
    if (statuses.size && Date.now() >= next) {
      const now = Date.now(); next = now + 15000;
      for (const [key, status] of statuses) panel.status(key, statusText(status, now));
    }
  };
}
