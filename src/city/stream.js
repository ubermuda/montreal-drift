// Keeps the part of the map around the car in memory: fetches what comes near, builds it one piece at a time, drops what is
// far behind. Used for the tiles (city.js) and for the streets that traffic drives on. No drawing and no clock in here.

// ready() checks a square, but builds are selected by centre distance.
// At large map scales even the nearest corner tile can otherwise be unreachable.
export const buildRadius = (size, radius) => Math.ceil(Math.SQRT2 * (radius + size/2)) + 1;

const AT_ONCE = 6; // downloads
const AHEAD = 300; // metres: what lies in the direction of travel goes first

/**
 * cells: Map of "column_row" -> anything with the middle of that square as x, z in metres.
 * load(cell, signal) -> promise of its data, or null where there turns out to be nothing.
 * build(cell, data) -> what drop(built) needs later. fetch, near, far: metres from the car within which a square is
 * downloaded, built, and beyond which it is dropped again.
 */
export function createStream({ cells, size, load, build, drop, ...reach }) {
  let { fetch, near, far } = reach;
  const coming = new Map(); const waiting = new Map(); const built = new Map(); const later = new Map(); // by key: AbortController, data, result, tries
  let list = []; let hereX = Infinity; let hereZ = 0; let x = 0; let z = 0; let turn = 0;
  const away = (c) => Math.hypot(c.x - x, c.z - z);
  const absent = new Map();
  const around = (r, visit, x0 = x, z0 = z, retry = false) => {
    const i0 = Math.floor((x0 - r) / size); const i1 = Math.floor((x0 + r) / size); const j0 = Math.floor((-z0 - r) / size); const j1 = Math.floor((-z0 + r) / size);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = `${i}_${j}`; const c = cells.get(key) ?? (retry && absent.get(key)); if (c) visit(key, c); }
  };

  // A second neighbourhood, only while checking a GPS destination. Keep the
  // driver's normal stream running at its original location until commit.
  const pinned = new Map();
  async function prepare(px, pz, r, signal) {
    signal.throwIfAborted();
    const keys = [];
    around(r, (key, c) => keys.push({ key, c }), px, pz, true);
    const release = () => { for (const { key } of keys) if (pinned.get(key) === signal) pinned.delete(key); };
    signal.addEventListener('abort', release, { once: true });
    for (const { key } of keys) {
      pinned.set(key, signal);
      coming.get(key)?.abort(); coming.delete(key);
    }
    const missing = keys.filter(({ key }) => !built.has(key));
    for (let i = 0; i < missing.length; i += AT_ONCE) {
      const batch = missing.slice(i, i + AT_ONCE);
      const data = await Promise.all(batch.map(({ key, c }) => waiting.get(key) ?? load(c, signal)));
      for (const [j, { key, c }] of batch.entries()) {
        signal.throwIfAborted();
        if (!data[j]) throw new Error('Missing map square');
        waiting.delete(key); later.delete(key);
        if (absent.delete(key)) cells.set(key, c);
        built.set(key, { c, result: build(c, data[j]) });
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    signal.throwIfAborted();
  }

  function start(key, c) {
    const stop = new AbortController(); coming.set(key, stop);
    load(c, stop.signal).then((data) => { if (stop.signal.aborted) return; coming.delete(key); later.delete(key); if (data) waiting.set(key, data); else { absent.set(key, c); cells.delete(key); } hereX = Infinity; }, () => {
      if (stop.signal.aborted) return;
      coming.delete(key); const tries = (later.get(key)?.tries ?? 0) + 1; later.set(key, { tries, at: turn + Math.min(600, 30 * 2 ** tries) }); // the connection failed: again in a moment
    });
  }
  function look() {
    const dx = x - hereX; const dz = z - hereZ; const moved = Math.hypot(dx, dz); const lead = moved > 1 && moved < AHEAD ? AHEAD / moved : 0;
    hereX = x; hereZ = z; const ax = x + dx * lead || x; const az = z + dz * lead || z;
    list = []; around(fetch, (key, c) => { if (!built.has(key) && away(c) < fetch) list.push({ key, c, d: Math.hypot(c.x - ax, c.z - az) }); }); list.sort((a, b) => a.d - b.d);
    for (const [key, stop] of coming) if (away(cells.get(key)) > fetch + size) { stop.abort(); coming.delete(key); }
    for (const key of waiting.keys()) if (away(cells.get(key)) > fetch + size) waiting.delete(key);
  }
  const make = ({ key, c }) => { const data = waiting.get(key); waiting.delete(key); built.set(key, { c, result: build(c, data) }); };

  return {
    built, prepare,
    /** Other distances from now on: { fetch, near, far }. */
    resize(to) { if (to.near === near) return; ({ fetch, near, far } = to); hereX = Infinity; },
    /** Call every frame. Builds or drops at most one square. */
    update(px, pz) {
      x = px; z = pz; turn++;
      if (Math.hypot(x - hereX, z - hereZ) > size / 5 || turn % 30 === 0) look();
      for (const o of list) { if (coming.size >= AT_ONCE) break; if (!pinned.has(o.key) && !coming.has(o.key) && !waiting.has(o.key) && !built.has(o.key) && cells.has(o.key) && !(later.get(o.key)?.at > turn)) start(o.key, o.c); }
      const next = list.find((o) => !pinned.has(o.key) && waiting.has(o.key) && away(o.c) < near); if (next) { make(next); return; }
      for (const [key, { c, result }] of built) if (!pinned.has(key) && away(c) > far) { built.delete(key); drop(result); return; }
    },
    /** Is everything within r metres of this place built? */
    ready(px, pz, r) { let ok = true; around(r, (key) => { ok &&= built.has(key); }, px, pz); return ok; },
    /** How many squares are wanted around the car right now. */
    wanted() { let n = 0; around(near, (key, c) => { if (away(c) < near) n++; }); return n; },
  };
}

/** Feeds the streets around the car to the traffic. names: the squares there are, from map.json. */
export function streamRoads(traffic, url, names = [], scale = 1) {
  const cells = new Map(names.map((name) => { const [i, j] = name.split('_').map(Number); return [name, { name, x: (i + 0.5) * 1000 * scale, z: -(j + 0.5) * 1000 * scale }]; }));
  const size = 1000 * scale;
  const near = Math.max(1700, buildRadius(size,400));
  return createStream({
    cells, size, fetch: near+500, near, far: near+1100,
    load: async ({ name }, signal) => {
      const r = await fetch(`${url}roads/${name}.json`, { signal });
      // Only a missing file should remove a square from the map. Reject temporary errors and offline fallback pages.
      if (r.status === 404 || r.status === 410) return null;
      if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(`roads/${name}.json: ${r.status}`);
      const part = await r.json();
      if (!part?.roads || !part.junctions) throw new Error(`Invalid road square: ${name}`);
      return part;
    },
    build: ({ name }, data) => { traffic.add(name, data); return name; }, drop: (name) => traffic.drop(name),
  });
}
