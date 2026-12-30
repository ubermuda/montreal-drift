import { isFrench, onLanguageChange } from '../i18n.js';
import { createConditions, montrealTime } from './conditions.js';

export function statusText({ message, fr, updatedAt }, now) {
  const french = !!fr && isFrench();
  if (french) message = fr;
  if (!Number.isFinite(updatedAt)) return message;
  const minutes = Math.floor((now - updatedAt) / 60000);
  if (french) {
    const age = minutes < 0 ? 'heure dans le futur' : minutes < 1 ? 'à l’instant'
      : minutes >= 1440 ? 'il y a ' + Math.floor(minutes / 1440) + ' j' : 'il y a ' + minutes + ' min';
    return `${message} · ${montrealTime(updatedAt, true)} (${age})`;
  }
  const age = minutes < 0 ? 'future timestamp' : minutes < 1 ? 'just now'
    : minutes >= 1440 ? Math.floor(minutes / 1440) + ' d ago' : minutes + ' min ago';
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
    report(key, { message: 'Unavailable · Using default simulation', fr: 'Indisponible · Simulation par défaut' });
  }
  async function start() {
    if (loading) return;
    if (!layer) {
      loading = true;
      status({ message: 'Loading…', fr: 'Chargement…' });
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
      try { layer?.update(car, dt)?.catch(unavailable); } catch { unavailable(); }
    }
  };
}

export function createLiveSettings(context, panel, setConditions) {
  const { params, season } = context;
  const statuses = new Map();
  function report(key, status) {
    if (status) statuses.set(key, status);
    else statuses.delete(key);
    panel.status(key, status ? statusText(status, Date.now()) : '');
  }
  let previous = null;
  const conditions = createConditions((sun, sample) => {
    setConditions(sun, sample);
    if (sample !== previous) {
      season.setWeather(sample);
      previous = sample;
    }
    if (sample) {
      const road = { dry:'sèche', snow:'enneigée', wet:'mouillée', ice:'glacée' }[season.road];
      const grip = season.gripMultiplier.toFixed(2);
      return {
        message: `${season.road} · estimated grip ×${grip}`,
        fr: `Chaussée ${road} · adhérence estimée ×${grip.replace('.', ',')}`,
      };
    }
  }, report);
  const layers = [
    optionalLayer('liveTraffic', async () => (await import('./live-traffic.js')).createLiveTraffic, context, report),
    optionalLayer('liveBuses', async () => (await import('./live-buses.js')).createLiveBuses, context, report),
    optionalLayer('liveBixi', async () => (await import('./live-bixi.js')).createLiveBixi, context, report),
    optionalLayer('liveAircraft', async () => (await import('./live-aircraft.js')).createLiveAircraft, context, report),
  ];
  let next = 0;
  onLanguageChange(() => {
    for (const [key, status] of statuses) panel.status(key, statusText(status, Date.now()));
  });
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
