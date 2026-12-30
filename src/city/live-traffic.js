// MTMD reports disruptions, not vehicle speeds. See docs/live-traffic.md.
const REFRESH = 5 * 60_000, MAX_AGE = 3 * REFRESH;
const cell = (x, z) => Math.floor(x / 100) * 10000 + Math.floor(z / 100);

export function roadConditions(snapshot, now) {
  const { version, updatedAt, events } = snapshot;
  if (version !== 1 || !Number.isSafeInteger(updatedAt) || updatedAt > now + 30_000 || now - updatedAt >= MAX_AGE
    || !Array.isArray(events) || events.length > 1000) throw Error('Invalid or stale traffic snapshot');

  // Sample the lines once per refresh. Each sample is visible to all cells within 100 m.
  const grid = new Map();
  let budget = 30000;
  function sample(x, z, event) {
    if (--budget < 0) throw Error('Traffic geometry too large');
    const point = { x, z, event };
    for (const dx of [-100, 0, 100]) for (const dz of [-100, 0, 100]) {
      const key = cell(x + dx, z + dz);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(point);
    }
  }
  for (const event of events) {
    const { line, kind, id, until } = event;
    if (!['warning', 'works'].includes(kind) || !id?.startsWith(`mtmd:${kind}:`)
      || (kind === 'works' ? !Number.isSafeInteger(until) : until !== null)
      || !Array.isArray(line) || line.length < 4 || line.length % 2
      || !line.every(v => Number.isFinite(v) && Math.abs(v) < 100000)) throw Error('Invalid road report');
    sample(line[0], line[1], event);
    for (let i = 2; i < line.length; i += 2) {
      const dx = line[i] - line[i - 2], dz = line[i + 1] - line[i - 1];
      const n = Math.ceil(Math.hypot(dx, dz) / 20);
      for (let j = 1; j <= n; j++) sample(line[i - 2] + dx * j / n, line[i - 1] + dz * j / n, event);
    }
  }
  return (x, z, time) => {
    const nearby = grid.get(cell(x, z));
    if (!nearby) return 1;
    let factor = 1;
    for (const point of nearby) {
      if (point.event.until !== null && time >= point.event.until) continue;
      const distance = Math.hypot(point.x - x, point.z - z);
      const weight = point.event.kind === 'warning' ? 0.5 : 0.3;
      factor = Math.min(factor, 1 - weight * (1 - distance / 100));
    }
    return factor;
  };
}

export function createLiveTraffic({ traffic, report = () => {}, now = Date.now, fetcher = globalThis.fetch,
  url = import.meta.env?.VITE_TRAFFIC_URL || `${import.meta.env?.BASE_URL ?? '/'}live/traffic` }) {
  let enabled = false, request, next = 0, expires = 0, time;
  function clear(state, message, fr) {
    expires = 0;
    traffic.setRoadConditions(null);
    report({ state, message, fr, updatedAt: null });
  }
  async function refresh() {
    const controller = request = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetcher(url, { signal: controller.signal, credentials: 'omit' });
      if (!response.ok) throw Error('Snapshot unavailable');
      const data = await response.json();
      if (controller !== request || controller.signal.aborted) throw Error('Cancelled');
      time = now();
      const factor = roadConditions(data, time);
      expires = data.updatedAt + MAX_AGE;
      traffic.setRoadConditions((x, z) => factor(x, z, time));
      const warnings = data.events.filter(e => e.kind === 'warning').length;
      const works = data.events.filter(e => e.kind === 'works' && e.until > time).length;
      const fr = `MTMD · avertissements : ${warnings}, chantiers : ${works} · ralentissements estimés`;
      report({ state: 'estimated', fr, message: `MTMD · ${warnings} warning${warnings === 1 ? '' : 's'}, ${works} work zone${works === 1 ? '' : 's'} · estimated slowdowns`, updatedAt: data.updatedAt });
    } catch {
      if (controller === request && now() >= expires) clear('offline', 'Simulated traffic · no fresh road reports', 'Circulation simulée · aucun avis récent');
    } finally {
      clearTimeout(timer);
      if (controller === request) request = null;
    }
  }
  function update() {
    if (!enabled) return;
    time = now();
    if (expires && time >= expires) clear('offline', 'Simulated traffic · road reports expired', 'Circulation simulée · avis périmés');
    if (!request && time >= next) {
      next = time + REFRESH;
      return refresh();
    }
  }
  function setEnabled(value) {
    if (enabled === value) return;
    enabled = value;
    request?.abort();
    request = null;
    next = 0;
    if (!enabled) return clear('off', 'Simulated traffic', 'Circulation simulée');
    report({ state: 'loading', message: 'Checking MTMD road reports', fr: 'Vérification des avis du MTMD', updatedAt: null });
    return update();
  }
  return { setEnabled, update };
}
