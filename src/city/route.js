// Finding the way: the street network, the quickest way through it, its turns, and keeping track of the car along it.
// Plain code, no drawing. Everything is in map metres, +x east, +z south.

// How many metres of an ordinary street each kind feels like: big streets are preferred, lanes only used to get somewhere on them.
const FEEL = { motorway: 0.8, trunk: 0.85, primary: 0.9, secondary: 0.95, tertiary: 1, residential: 1.1, unclassified: 1.1, living_street: 1.4, service: 2.5, raceway: 2.5 };
const LEAST = Math.min(...Object.values(FEEL));
const TURN = 20; const UTURN = 150; const BEHIND = 80; // the same, for turning at a junction, turning back at one, and setting off backwards
const AGAINST = 6; // driving a one-way street the wrong way, only where there is no legal way at all

/** Adds up the steps in gps.json (see tools/map/make_gps.py). */
export function unpack(raw) {
  const nodes = new Float64Array(raw.nodes.length); for (let i = 0; i < nodes.length; i++) nodes[i] = raw.nodes[i] + (i > 1 ? nodes[i - 2] : 0);
  const edges = raw.edges.map(([name, kind, oneway, from, to, ...bends]) => {
    const line = [nodes[from * 2], nodes[from * 2 + 1]]; for (const b of bends) line.push(line[line.length - 2] + b); line.push(nodes[to * 2], nodes[to * 2 + 1]);
    for (let i = 0; i < line.length; i++) line[i] /= 10;
    let length = 0; for (let i = 2; i < line.length; i += 2) length += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
    return { name, kind: raw.kinds[kind], oneway: !!oneway, from, to, line, length };
  });
  const streets = raw.streets.map(([label, name, n]) => {
    const out = n.slice(); for (let i = 4; i < n.length; i++) if (i % 4 !== 1) out[i] += out[i - 4];
    return [label, name, out];
  });
  return { ...raw, nodes: nodes.map((v) => v / 10), edges, streets };
}

/** The closest point on a line: { d, along, x, z, dx, dz }, with dx, dz the way the line runs there. */
export function closest(line, x, z) {
  let best = { d: Infinity }; let along = 0;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const dx = line[i + 2] - line[i]; const dz = line[i + 3] - line[i + 1]; const long = Math.hypot(dx, dz); if (!long) continue;
    const t = Math.max(0, Math.min(1, ((x - line[i]) * dx + (z - line[i + 1]) * dz) / long / long)); const px = line[i] + dx * t; const pz = line[i + 1] + dz * t; const d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, along: along + long * t, x: px, z: pz, dx: dx / long, dz: dz / long };
    along += long;
  }
  return best;
}

/** Part of a line between two distances along it; runs backwards if a > b. */
function part(line, a, b) {
  const lo = Math.min(a, b); const hi = Math.max(a, b); const out = []; let along = 0; const put = (x, z) => out.push([x, z]);
  for (let i = 0; i + 3 < line.length; i += 2) {
    const dx = line[i + 2] - line[i]; const dz = line[i + 3] - line[i + 1]; const long = Math.hypot(dx, dz); if (!long) continue; const end = along + long;
    if (end >= lo && along <= hi) { if (!out.length) put(line[i] + (dx * Math.max(0, lo - along)) / long, line[i + 1] + (dz * Math.max(0, lo - along)) / long); const t = Math.min(1, (hi - along) / long); put(line[i] + dx * t, line[i + 1] + dz * t); }
    along = end;
  }
  return a > b ? out.reverse() : out;
}

const bend = (ax, az, bx, bz) => Math.atan2(ax * bz - az * bx, ax * bx + az * bz); // above 0 is to the right, seen from above with south down

export function createRouter({ nodes, edges }) {
  const count = nodes.length / 2; const at = Array.from({ length: count }, () => []);
  edges.forEach((e, i) => { at[e.from].push(i * 2); at[e.to].push(i * 2 + 1); }); // a state is an edge times two, plus 1 when driven from its end to its start
  const leave = (s) => { const l = edges[s >> 1].line; const n = l.length; return s & 1 ? [l[n - 4] - l[n - 2], l[n - 3] - l[n - 1]] : [l[2] - l[0], l[3] - l[1]]; };
  const arrive = (s) => leave(s ^ 1).map((v) => -v); const last = (s) => (s & 1 ? edges[s >> 1].from : edges[s >> 1].to);
  const against = (s) => s & 1 && edges[s >> 1].oneway;

  /** The street a point belongs to. rate(edge, spot) says how good a candidate is, in metres; Infinity rules it out. */
  function snap(x, z, rate) {
    let best = null; let least = Infinity;
    edges.forEach((e, i) => { const p = closest(e.line, x, z); const r = rate(e, p); if (r < least) { least = r; best = { ...p, edge: i }; } });
    return best;
  }
  const start = (x, z, fx, fz) => snap(x, z, (e, p) => p.d + 8 * (e.oneway ? 1 - (p.dx * fx + p.dz * fz) : 1 - Math.abs(p.dx * fx + p.dz * fz)));
  /** Where to stop for a place: its street, or both halves of it where it is divided, since either will do. */
  function goals(x, z, street = -1) {
    const best = (street >= 0 && snap(x, z, (e, p) => (e.name === street && p.d < 150 ? p.d : Infinity))) || snap(x, z, (e, p) => p.d + (e.kind === 'service' ? 25 : 0));
    if (!best) return []; const { name, length } = edges[best.edge]; const out = [best]; if (name < 0 || best.along < 1 || best.along > length - 1) return out;
    edges.forEach((e, i) => { if (e.name !== name || i === best.edge) return; const p = closest(e.line, x, z); if (p.d < best.d + 30 && p.along > 1 && p.along < e.length - 1) out.push({ ...p, edge: i }); });
    return out;
  }

  function search(a, ends, fx, fz, legal) {
    const cost = new Float64Array(edges.length * 2 + 1).fill(Infinity); const from = new Int32Array(cost.length).fill(-1); const END = edges.length * 2; const done = new Uint8Array(cost.length);
    const slack = Math.max(...ends.map((b) => Math.hypot(b.x - ends[0].x, b.z - ends[0].z))); const byEdge = new Map(ends.map((b) => [b.edge, b]));
    const heap = []; const less = (p, q) => p[0] < q[0];
    const push = (v) => { let i = heap.push(v) - 1; while (i && less(v, heap[(i - 1) >> 1])) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = v; };
    const pop = () => { const top = heap[0]; const v = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && less(heap[c + 1], heap[c])) c++; if (!less(heap[c], v)) break; heap[i] = heap[c]; i = c; } heap[i] = v; } return top; };
    const rate = (s) => FEEL[edges[s >> 1].kind] * (against(s) ? (legal ? Infinity : AGAINST) : 1);
    const reach = (s, g, parent) => { if (g < cost[s]) { cost[s] = g; from[s] = parent; const n = last(s); push([g + (s === END ? 0 : Math.max(0, Math.hypot(nodes[n * 2] - ends[0].x, nodes[n * 2 + 1] - ends[0].z) - slack) * LEAST), s]); } };
    let end = null; const finish = (g, parent, b) => { if (g < cost[END]) { cost[END] = g; from[END] = parent; end = b; push([g, END]); } };
    let direct = null; // start and goal on the same street, with nothing in between
    for (const way of [0, 1]) {
      const s = a.edge * 2 + way; const r = rate(s); if (r === Infinity) continue;
      const back = (a.dx * fx + a.dz * fz) * (way ? -1 : 1) < -0.2 ? BEHIND : 0; const whole = edges[a.edge].length;
      const b = byEdge.get(a.edge); const ahead = b && (way ? a.along - b.along : b.along - a.along);
      if (b && ahead >= 0 && back + ahead * r < cost[END]) { direct = way; finish(back + ahead * r, -1, b); }
      reach(s, back + (way ? a.along : whole - a.along) * r, -1);
    }
    while (heap.length) {
      const [, s] = pop(); if (done[s]) continue; done[s] = 1; if (s === END) break;
      const n = last(s); const [ix, iz] = arrive(s); const crossing = at[n].length > 2;
      for (const t of at[n]) {
        const r = rate(t); const b = byEdge.get(t >> 1); if (r === Infinity || (done[t] && !b)) continue;
        let g = cost[s];
        if (t === (s ^ 1)) g += UTURN; else if (crossing && Math.abs(bend(ix, iz, ...leave(t))) > 0.7) g += TURN;
        if (b) finish(g + (t & 1 ? edges[b.edge].length - b.along : b.along) * r, s, b);
        reach(t, g + edges[t >> 1].length * r, s);
      }
    }
    if (cost[END] === Infinity) return null;
    const path = []; for (let s = from[END]; s >= 0; s = from[s]) path.unshift(s);
    return { path, direct, b: end };
  }

  /** From the car at x, z, pointing along fx, fz, to a place. Returns null if there is no way. */
  return function route({ x, z, fx, fz, to }) {
    const a = start(x, z, fx, fz); const ends = goals(to.x, to.z, to.street); if (!a || !ends.length) return null;
    const legal = search(a, ends, fx, fz, true); const found = legal ?? search(a, ends, fx, fz, false); if (!found) return null; const { b } = found;
    const legs = []; // [state, line]
    if (!found.path.length) legs.push([a.edge * 2 + found.direct, part(edges[a.edge].line, a.along, b.along)]);
    else {
      found.path.forEach((s, i) => { const whole = edges[s >> 1].length; legs.push([s, part(edges[s >> 1].line, i ? (s & 1 ? whole : 0) : a.along, s & 1 ? 0 : whole)]); });
      const n = last(found.path.at(-1)); const enter = edges[b.edge].from === n && edges[b.edge].to === n ? (b.along < edges[b.edge].length / 2 ? 0 : 1) : edges[b.edge].from === n ? 0 : 1;
      legs.push([b.edge * 2 + enter, part(edges[b.edge].line, enter ? edges[b.edge].length : 0, b.along)]);
    }
    const points = []; const far = []; const joints = []; let total = 0;
    const put = (px, pz) => { const n = points.length; const d = n ? Math.hypot(px - points[n - 2], pz - points[n - 1]) : 0; if (n && d < 0.05) return; total += d; points.push(px, pz); far.push(total); };
    if (a.d > 6) put(x, z); // off the street: head for it first
    legs.forEach(([s, line], i) => { if (i) { const node = s & 1 ? edges[s >> 1].to : edges[s >> 1].from; joints.push({ at: total, choices: at[node].length, name: edges[s >> 1].name, before: edges[legs[i - 1][0] >> 1].name, back: s === (legs[i - 1][0] ^ 1) }); } for (const [px, pz] of line) put(px, pz); });
    if (points.length < 4) { points.push(b.x + b.dx * 0.1, b.z + b.dz * 0.1); far.push(total += 0.1); if (points.length < 4) { points.unshift(x, z); far.unshift(0); } }
    const way = { points: Float32Array.from(points), far: Float32Array.from(far), total, legal: !!legal };
    const side = bend(...heading(way, total - 3, total), to.x - b.x, to.z - b.z);
    return { ...way, turns: turns(way, joints), side: Math.hypot(to.x - b.x, to.z - b.z) < 4 ? 0 : Math.sign(side), gap: Math.hypot(to.x - b.x, to.z - b.z), end: { x: b.x, z: b.z } };
  };
}

/** Where a route is after so many metres. from is any earlier point number, to save looking. */
export function spot({ points, far }, metres, from = 0) {
  let i = from; const n = far.length; while (i < n - 2 && far[i + 1] < metres) i++;
  const t = Math.max(0, Math.min(1, (metres - far[i]) / (far[i + 1] - far[i] || 1))); const dx = points[i * 2 + 2] - points[i * 2]; const dz = points[i * 2 + 3] - points[i * 2 + 1]; const long = Math.hypot(dx, dz) || 1;
  return { i, x: points[i * 2] + dx * t, z: points[i * 2 + 1] + dz * t, dx: dx / long, dz: dz / long };
}
function heading(way, a, b) { const p = spot(way, Math.max(0, a)); const q = spot(way, Math.min(way.total, b)); const long = Math.hypot(q.x - p.x, q.z - p.z); return long < 0.01 ? [p.dx, p.dz] : [(q.x - p.x) / long, (q.z - p.z) / long]; }

/** What to tell the driver: { at, angle, kind: 'left' | 'right' | 'bear-left' | 'bear-right' | 'back', name }. */
function turns(way, joints) {
  const out = [];
  joints.forEach((j, n) => {
    if (j.choices < 3 && !j.back) return; // the street merely bends
    const angle = j.back ? Math.PI : bend(...heading(way, j.at - 10, j.at), ...heading(way, j.at, j.at + 10)); const wide = Math.abs(angle);
    if (wide < 0.35 || (wide < 0.75 && j.name === j.before)) return;
    // The first name after the turn; little links between the halves of a boulevard have none, or the wrong one.
    let name = j.name; for (let k = n + 1; k < joints.length && joints[k].at < j.at + (name < 0 ? 60 : 12); k++) if (joints[k].name >= 0) name = joints[k].name;
    const was = out.at(-1);
    if (was && j.at - was.at < 26) { // crossing a divided street, or a corner drawn in two pieces: one move for the driver
      const both = was.angle + angle;
      if (Math.abs(both) < 0.35) { if (j.at - was.at < 18) { out.pop(); return; } } else if (Math.sign(was.angle) === Math.sign(angle)) { was.angle = both; was.name = name; return; }
    }
    out.push({ at: j.at, angle, name });
  });
  return out.map((t) => ({ ...t, kind: Math.abs(t.angle) > 2.6 ? 'back' : (Math.abs(t.angle) < 0.75 ? 'bear-' : '') + (t.angle > 0 ? 'right' : 'left') }));
}

/** Keeps track of a car along a route. */
export function createFollower(way) {
  let i = 0; let best = 0; let at = 0; let off = 0;
  return {
    /** Returns { at: metres driven, i: point number, off: metres from the route, lost: time for a new route }. */
    update(x, z, dt) {
      const { points, far } = way; let d = Infinity; let k = i; while (k > 0 && far[k] > at - 40) k--;
      for (; k < far.length - 1 && (far[k] < at + 120 || d > 30 && far[k] < at + 400); k++) {
        const ax = points[k * 2]; const az = points[k * 2 + 1]; const dx = points[k * 2 + 2] - ax; const dz = points[k * 2 + 3] - az; const long = dx * dx + dz * dz; if (!long) continue;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long)); const q = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (q < d - 0.01) { d = q; i = k; at = far[k] + (far[k + 1] - far[k]) * t; }
      }
      best = Math.max(best, at); off = d > 26 ? off + dt : 0;
      return { at, i, off: d, lost: off > 0.7 || best - at > 45 };
    },
  };
}
