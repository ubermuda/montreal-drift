// Positions use the same local EPSG:2950 metres as the streamed roads.
// Feed times are Unix seconds. updatedAt is in milliseconds for Date.
const fresh = (t, now) => Number.isSafeInteger(t) && t > now - 90 && t <= now + 10;
const label = value => typeof value === 'string' && value.trim() && value.length <= 128;

export function readBuses(feed, now, scale = 1) {
  if (!Array.isArray(feed?.buses) || feed.buses.length > 5000) throw Error('invalid');
  if (!fresh(feed.timestamp, now)) throw Error('stale');
  const rows = new Map();
  for (const row of feed.buses) {
    if (!label(row?.id) || !label(row.route) || !fresh(row.timestamp, now)) continue;
    const { id, x, z, bearing, speed } = row;
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 35000 || Math.abs(z) > 30000) continue;
    if (bearing != null && !(Number.isFinite(bearing) && bearing >= 0 && bearing <= 360)) continue;
    if (rows.get(id)?.timestamp >= row.timestamp) continue;
    rows.set(id, { id, x: x * scale, z: z * scale, bearing, timestamp: row.timestamp,
      speed: Number.isFinite(speed) && speed >= 0 && speed < 40 ? speed : undefined,
      route: row.route.trim(), destination: label(row.destination) ? row.destination.trim() : '' });
  }
  if (!rows.size) throw Error('no fresh vehicles');
  return [...rows.values()];
}

export function createLiveBuses({ traffic, report = () => {}, scale = traffic.scale ?? 1, url = import.meta.env?.VITE_STM_SNAPSHOT, fetcher = fetch, now = Date.now }) {
  let timer, expiry, request, disposed = false;
  let state = { mode: 'off', reason: '', count: 0, updatedAt: null };
  let vehicles = [], roads, lastX = Infinity, lastZ = 0;
  function announce(message, fr) {
    report({ state: state.mode, message, fr, updatedAt: state.updatedAt });
  }
  function fallback(reason, mode = 'simulated') {
    clearTimeout(expiry);
    vehicles = [];
    traffic.setLiveBuses(null);
    state = { mode, reason, count: 0, updatedAt: null };
    const fr = {
      invalid:'données invalides', stale:'données périmées', 'no fresh vehicles':'aucune position récente',
      loading:'chargement', 'not configured':'source non configurée',
    }[reason] ?? 'données indisponibles';
    announce(reason ? 'STM · simulated buses · ' + reason : 'Off', reason ? 'STM · autobus simulés · ' + fr : 'Désactivé');
  }
  function apply(feed) {
    clearTimeout(expiry);
    const time = now() / 1000;
    try {
      const rows = readBuses(feed, time, scale);
      vehicles = rows;
      roads = null;
      state = { mode: 'live', reason: '', count: rows.length, updatedAt: feed.timestamp * 1000 };
      announce('STM · ' + rows.length + ' reports · estimated motion', 'STM · positions reçues : ' + rows.length + ' · déplacements estimés');
      const until = Math.min(feed.timestamp, ...rows.map(r => r.timestamp)) + 90;
      expiry = setTimeout(() => apply(feed), Math.ceil((until - time) * 1000));
    } catch (e) { fallback(e.message); }
  }
  async function poll() {
    const current = request = new AbortController();
    const timeout = setTimeout(() => current.abort(), 8000);
    try {
      const res = await fetcher(url, { signal: current.signal, cache: 'no-store', mode: 'same-origin', credentials: 'omit', redirect: 'error' });
      if (!res.ok) throw Error();
      const feed = await res.json();
      if (current === request) apply(feed);
    } catch {
      if (current === request) fallback('unavailable');
    } finally {
      clearTimeout(timeout);
      if (current === request) timer = setTimeout(poll, 30000);
    }
  }
  function setEnabled(on) {
    if (disposed || !!on === (state.mode !== 'off')) return;
    clearTimeout(timer);
    request?.abort();
    request = null;
    if (!on) return fallback('', 'off');
    fallback(url ? 'loading' : 'not configured');
    if (url) return poll();
  }
  function update(car) {
    if (!vehicles.length) return;
    if (roads === traffic.lanes && Math.hypot(car.x - lastX, car.z - lastZ) < 50) return;
    lastX = car.x; lastZ = car.z; roads = traffic.lanes;
    const matches = [];
    for (const row of vehicles) {
      if (Math.hypot(row.x - car.x, row.z - car.z) > 390) continue;
      const spot = matchBus(row, roads, scale);
      if (spot) matches.push({ ...spot, row });
    }
    traffic.setLiveBuses(matches);
  }
  return { setEnabled, update, status: () => ({ ...state }), dispose() { setEnabled(false); disposed = true; } };
}

// Prefer a parallel lane in the reported direction over a closer crossing road.
export function matchBus(row, lanes, scale) {
  let best, score = Infinity;
  const angle = row.bearing * Math.PI / 180;
  for (const lane of lanes) {
    if (lane.junction && !lane.turns.length) continue;
    const { points: p, at } = lane;
    for (let i = 1; i < at.length; i++) {
      const k = i * 2, x = p[k - 2], z = p[k - 1], dx = p[k] - x, dz = p[k + 1] - z;
      const length = at[i] - at[i - 1];
      if (!length) continue;
      const t = Math.max(0, Math.min(1, ((row.x - x) * dx + (row.z - z) * dz) / (length * length)));
      const gap = Math.hypot(row.x - x - t * dx, row.z - z - t * dz) / scale;
      if (gap > 18) continue;
      const dot = row.bearing == null ? 1 : (dx * Math.sin(angle) - dz * Math.cos(angle)) / length;
      const cost = gap + 16 * (1 - dot);
      if (dot < 0.5 || cost >= score) continue;
      score = cost;
      best = { lane, s: at[i - 1] + t * length, x: x + t * dx, z: z + t * dz };
    }
  }
  return best;
}
