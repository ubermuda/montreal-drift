// A directory keyed by tile centre, then one byte per run of 1–8 consecutive
// walls. Low five bits are the material (0–8), plus 9 for a shop on the street.
export function readFacades(buffer) {
  const view = new DataView(buffer);
  const count = view.getUint32(0, true), start = 4 + count * 16;
  const tiles = new Map();
  for (let at = 4; at < start; at += 16) {
    const x = view.getInt16(at, true), z = view.getInt16(at + 2, true);
    const offset = view.getUint32(at + 8, true), length = view.getUint32(at + 12, true);
    tiles.set(x * 65536 + z, { checksum: view.getUint32(at + 4, true), runs: new Uint8Array(buffer, start + offset, length) });
  }
  return (x, z) => tiles.get(x * 65536 + z);
}

// The last vertex of both wall triangles is the low starting corner. Its
// flat attributes carry width and top in 1/64 m, independent of terrain.
// Walk the original indices, even when a custom model hides some triangles.
// Only change the draped render buffer. Collisions and landmarks use raw tags.
export function dressWalls({ verts, index }, data, record) {
  const size = new Uint16Array(data.length / 5 * 2);
  const corners = [];
  let checksum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i + 2] * 4;
    if (verts[a + 3] < 16 * 256) continue;
    const b = index[i + 1] * 4;
    if (verts[index[i] * 4 + 1] !== verts[a + 1] || verts[b + 1] <= verts[a + 1]) continue;
    size[a / 2] = Math.round(Math.hypot(verts[b] - verts[a], verts[b + 2] - verts[a + 2]));
    size[a / 2 + 1] = verts[b + 1];
    corners.push(a);
    checksum += corners.length * (verts[a] + 31 * verts[a + 1] + 997 * verts[a + 2] + 8191 * verts[a + 3] + verts[b + 1]);
  }
  // Stale or missing metadata: infer from the original brick, office, glass,
  // stone, bungalow and house tags instead of applying another wall's finish.
  const runs = record?.checksum === (checksum >>> 0) ? record.runs : null;
  const fallback = [1, 6, 7, 0, 2, 1];
  let at = 0, left = 0, finish;
  for (const a of corners) {
    const tag = verts[a + 3];
    if (!left && runs && at < runs.length) {
      const byte = runs[at++];
      finish = byte & 31;
      left = 1 + (byte >> 5);
    }
    const m = left ? finish : fallback[(tag >> 8) - 16] ?? 1;
    if (left) left--;
    data[a / 4 * 5 + 3] = ((24 + m) << 8) | (tag & 255);
  }
  return size;
}

export const facadeShader = /* glsl */`
  flat varying vec2 vWall;
  float way; // 1 paper, 2 masonry, 3 cartoon
  float between(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) * smoothstep(b + w, b - w, x); }
  vec3 pick(float r, vec3 a, vec3 b, vec3 c, vec3 d) { return r < .25 ? a : r < .5 ? b : r < .75 ? c : d; }

  // Blocks or bricks drawn on a wall: size of one, how much neighbours differ, how dark the joints are.
  vec3 laid(vec3 c, vec2 at, vec2 size, float vary, float joint, float seed, vec2 w) {
    float row = floor(at.y / size.y); vec2 q = vec2(at.x / size.x + mod(row, 2.0) * .5, at.y / size.y), id = floor(q), f = fract(q), e = w / size;
    float soft = 1.0 - smoothstep(.16, .5, max(e.x, e.y)), h = hash(vec3(id + 200.0, seed)); float shown = 1.0;
    if (way > 2.5) { // cartoon: only a few of them, in groups, and fatter
      vec2 g = floor(vec2(id.x + floor(id.y / 3.0) * 1.7, id.y) / vec2(4.0, 3.0)); shown = step(.70, hash(vec3(g + 90.0, seed))) * step(.25, h);
    }
    float line = max(smoothstep(.05 + e.x, .05 - e.x, min(f.x, 1.0 - f.x) * size.x / size.y), smoothstep(.09 + e.y, .09 - e.y, min(f.y, 1.0 - f.y)));
    c *= 1.0 + (h - .5) * vary * shown * soft; return c * (1.0 - joint * line * shown * soft);
  }

  // Materials: 0 greystone, 1 red brick, 2 buff brick, 3 plain brick side, 4 stone warehouse, 5 grand old block, 6 concrete, 7 glass, 8 condos.
  vec3 facade(float m, float shop, float seed, vec3 p, vec3 n, inout vec3 glow) {
    vec2 along = normalize(vec2(-n.z, n.x)); float u = abs(dot(p.xz - vCorner.xz, along)), L = max(vWall.x, .2), T = vWall.y, B = vCorner.y, y = p.y;
    float r = hash(vec3(seed, 7.0, 3.0)), r2 = hash(vec3(seed, 11.0, 5.0)), r3 = hash(vec3(seed, 5.0, 23.0)), side = seed + floor(along.x * 7.0 + .5) * 17.0;
    vec2 w = max(vec2(fwidth(u), fwidth(y)) * .6, vec2(.002)); float soft = max(w.x, w.y), near = 1.0 - smoothstep(.10, .40, soft);
    // The mix: cut stone gets its blocks, brick houses and condos are cartoon, concrete and glass stay plain. Colours, trims and lit windows are shared, so that it stays one city.
    way = m < .5 || m > 3.5 && m < 5.5 ? 2.0 : m > 5.5 && m < 7.5 ? 1.0 : 3.0;
    bool toy = way > 2.5, drawn = way > 1.5; const float lift = .75, fat = 1.0 + .9 * lift;

    // What each one is made of: wall, trim, size of a window bay and of the window in it (metres), top band.
    vec3 body, trim = vec3(.40, .39, .53), frame, pane = vec3(.055, .045, .13); float bay = 3.0, storey = 3.4, wide = 1.3, tall = 1.9, crown = .9, lit = .22; vec2 block = vec2(.62, .24); float vary = .34, joint = .30;
    if (m < .5)      { body = pick(r, vec3(.25,.255,.36), vec3(.30,.295,.40), vec3(.22,.235,.33), vec3(.31,.285,.36)); trim = body * 1.45; bay = 2.5; wide = 1.15; tall = 2.0; block = vec2(1.15, .52); vary = .30; joint = .26; }
    else if (m < 1.5) { body = pick(r, vec3(.33,.085,.085), vec3(.25,.060,.085), vec3(.38,.125,.085), vec3(.21,.070,.10)); trim = pick(r2, vec3(.44,.42,.54), vec3(.40,.36,.44), vec3(.46,.40,.42), vec3(.38,.38,.52)); bay = 2.7; wide = 1.2; }
    else if (m < 2.5) { body = pick(r, vec3(.38,.235,.17), vec3(.31,.18,.14), vec3(.24,.125,.105), vec3(.42,.29,.22)); trim = vec3(.45, .41, .50); bay = 3.5; wide = 2.1; tall = 1.55; storey = 3.0; crown = .45; lit = .28; }
    else if (m < 3.5) { body = pick(r, vec3(.20,.075,.095), vec3(.165,.070,.10), vec3(.225,.10,.095), vec3(.17,.095,.12)); trim = body * 1.5; bay = 5.2; wide = 1.0; tall = 1.5; crown = .28; lit = .30; }
    else if (m < 4.5) { body = pick(r, vec3(.27,.26,.35), vec3(.32,.285,.34), vec3(.24,.245,.35), vec3(.30,.24,.275)); trim = body * 1.4; bay = 2.7; storey = 3.9; wide = 1.75; tall = 2.75; crown = 1.2; block = vec2(1.3, .6); vary = .24; joint = .25; }
    else if (m < 5.5) { body = pick(r, vec3(.36,.29,.30), vec3(.31,.285,.36), vec3(.33,.215,.18), vec3(.27,.13,.125)); trim = vec3(.44, .41, .50); bay = 2.9; storey = 3.6; wide = 1.35; tall = 2.0; crown = 1.7; block = vec2(1.2, .5); vary = .2; joint = .2; }
    else if (m < 6.5) { body = pick(r, vec3(.29,.27,.34), vec3(.22,.235,.34), vec3(.36,.29,.26), vec3(.28,.195,.215)); trim = body * 1.25; bay = 3.1; storey = 3.2; wide = 2.35; tall = 1.75; crown = .9; block = vec2(6.2, 3.2); vary = .10; joint = .16; lit = .27; }
    else if (m < 7.5) { body = pick(r, vec3(.05,.085,.19), vec3(.045,.11,.17), vec3(.075,.075,.18), vec3(.09,.10,.17)); trim = body * 2.1; bay = 1.7; storey = 3.8; wide = 1.55; tall = 2.7; crown = .5; vary = 0.0; joint = 0.0; lit = .24; }
    else             { body = pick(r, vec3(.11,.105,.17), vec3(.36,.35,.46), vec3(.17,.13,.17), vec3(.27,.12,.115)); trim = r2 < .5 ? vec3(.43, .42, .55) : vec3(.12, .11, .18); bay = 3.6; storey = 3.05; wide = 2.7; tall = 2.2; crown = .4; block = vec2(.9, .28); vary = .22; joint = .2; lit = .32; }
    { float g = dot(body, vec3(.33)); body = max(vec3(.02), mix(vec3(g), body, 1.0 + lift * (m > 5.5 ? .7 : .55))) * (1.0 + .22 * lift); trim = trim * (1.0 + .2 * lift) + vec3(.09, .06, .03) * lift; lit *= 1.0 + .55 * lift; wide *= 1.0 + .08 * lift; }
    if (!toy && drawn) { vary *= 1.5; joint *= 1.35; }
    frame = m > 6.5 && m < 7.5 ? trim : m > 7.5 || (m > 5.5) ? vec3(.10, .095, .17) : mix(vec3(.42, .39, .50), pick(r3, vec3(.10,.17,.16), vec3(.24,.06,.08), vec3(.42,.38,.46), vec3(.10,.10,.19)), .8);

    float street = B < 2.0 ? 1.0 : 0.0, ground = street * (shop > .5 ? min(4.3, T - B) : m > 3.5 && T > 12.0 && m < 7.5 ? 4.4 : 0.0);
    float foot = B + ground + (ground > 0.0 ? 0.0 : street * .75), room = T - crown - foot; // the storeys share what is left
    float rows = max(1.0, floor(room / storey + .4)), high = max(.01, room / rows), cols = max(1.0, floor((L - .5) / bay + .25)), step1 = L / cols;
    vec2 g = vec2(u / step1, (y - foot) / high), id = floor(g), f = fract(g), at = vec2((f.x - .5) * step1, (f.y - .52) * high); // metres from the middle of the window
    float has = step(0.0, g.y) * step(g.y, rows) * step(1.7, L) * step(1.9, room), h = hash(vec3(id + 400.0, side)), h2 = fract(h * 91.0);
    vec2 open = vec2(min(wide, step1 - .55), min(tall, high - .75)) * .5; if (m > 6.5 && m < 7.5) open = vec2(step1 - .14, high - .95) * .5;
    if (m > 2.5 && m < 3.5) has *= cols < 2.5 ? 1.0 : step(.40, hash(vec3(id.x, side, 31.0))); // a side wall has a window here and there

    // The wall itself.
    vec3 col = body; float lower = m > 3.5 && m < 5.5 && ground > 0.0 ? step(y, foot) : 0.0; if (m > 4.5 && m < 5.5) col = mix(col, vec3(.33, .31, .40), lower);
    if (drawn && joint > 0.0) col = m > 2.5 && m < 3.5 || m > .5 && m < 2.5 || m > 7.5 || m > 4.5 && m < 5.5 && lower < .5 && r > .5 ? laid(col, vec2(u, y), m > 7.5 || m > 4.5 ? block * .8 + .05 : block, vary, joint, seed, w) : laid(col, vec2(u, y - B), block, vary, joint, seed, w);
    if (drawn && m < 7.0) { col *= mix(.80, 1.06, smoothstep(B, B + 5.0, y)); col *= 1.0 - .22 * between(y, T - crown - .8, T - crown, .3); } // grime at the foot, shade under the cornice
    if (m < 1.5 && ground < .5) col = mix(col, m < .5 ? body * .78 : vec3(.27, .265, .36), street * smoothstep(B + .75 + w.y, B + .75 - w.y, y)); // stone base

    // Slate storey with dormers on some of the old houses.
    float slate = m < 1.5 && r2 > .62 && T - B > 7.5 && shop < .5 ? step(rows - 1.0, g.y) * step(0.0, g.y) : 0.0;
    if (slate > .5) { vec3 s = r3 < .5 ? vec3(.095, .095, .19) : vec3(.10, .15, .185); vec2 q = vec2(u / .7 + mod(floor(y / .4), 2.0) * .5, y / .4); col = s * (drawn ? 1.0 + (hash(vec3(floor(q), seed)) - .5) * .5 * near : 1.0); }

    // Upright piers and floor bands.
    if (m > 3.5 && m < 4.5 || m > 4.5 && m < 5.5 && r2 > .4) { float pier = smoothstep(.30 + w.x, .30 - w.x, step1 * .5 - abs(at.x)); col = mix(col, body * 1.22, pier * step(foot, y) * step(y, T - crown)); }
    if (m > 5.5 && m < 6.5) { float slab = smoothstep(.17 + w.y, .17 - w.y, high * .5 - abs((f.y - .5) * high)), fin = r2 > .45 ? smoothstep(.20 + w.x, .20 - w.x, step1 * .5 - abs(at.x)) : 0.0; col = mix(col, trim * 1.1, max(slab, fin) * has); }

    // Window: opening, frame, bars, glass, and the stone above and below it.
    float arch = m < 1.5 && r3 > .55 && id.y == rows - 1.0 || m > 3.5 && m < 4.5 && r3 > .35 && id.y == rows - 1.0 ? 1.0 : 0.0; vec2 q = at;
    if (toy && m < 5.5) { q -= (vec2(h, h2) - .5) * vec2(.16, .12); q += vec2(-q.y, q.x) * (h2 - .5) * .11; } // nothing hangs quite straight

    vec2 d = abs(q) - open; if (arch > .5) { float spring = open.y - open.x * .75; if (q.y > spring) d = vec2(length(vec2(q.x, (q.y - spring) / .75)) - open.x, -1.0); }
    float out1 = max(d.x, d.y), hole = smoothstep(soft, -soft, out1) * has, inner = smoothstep(soft, -soft, out1 + (m > 6.5 && m < 7.5 ? .02 : .10 * fat)) * has;
    if (m < 5.5 || m > 7.5) {
      float t = .16 * fat, over = between(q.y, open.y - .02, open.y + (m < 2.5 ? .30 : .2) * fat, w.y) * smoothstep(open.x + t + w.x, open.x + t - w.x, abs(q.x)), under = between(q.y, -open.y - .17 * fat, -open.y + .02, w.y) * smoothstep(open.x + t + w.x, open.x + t - w.x, abs(q.x));
      if (arch > .5) over = smoothstep(.26 * fat + soft, .26 * fat - soft, out1) * step(0.0, q.y);
      col = mix(col, slate > .5 ? vec3(.42, .39, .50) : trim, (m > 7.5 ? .0 : 1.0) * max(over, under) * has); if (slate > .5) col = mix(col, vec3(.42, .39, .50), smoothstep(.2 + soft, .2 - soft, out1) * has);
      if (drawn && m < 7.5) col = mix(col, vec3(.60, .58, .80), between(q.y, -open.y - .02, -open.y + .10 * fat, w.y) * smoothstep(open.x + .1, open.x, abs(q.x)) * has); // snow on the sill
    }
    if (toy) col = mix(col, vec3(.045, .03, .095), smoothstep(.085 + soft, .085 - soft, out1) * has * (m > 6.5 && m < 7.5 ? 0.0 : 1.0)); // ink round the opening
    col = mix(col, frame, hole);
    float bars = m > 6.5 && m < 7.5 ? 0.0 : m > 7.5 || m > 5.5 || m > 1.5 && m < 2.5 ? step(abs(q.x + open.x * .3), .045 * fat) : max(step(abs(q.y - open.y * .08), .05 * fat), m > 3.5 ? step(abs(q.x), .045) : 0.0);
    vec3 dusk = mix(pane, vec3(.17, .085, .22), smoothstep(-1.0, 1.0, q.y / open.y) * .55);
    if (m > 6.5 && m < 7.5) { float tone = facet(vec2(u + seed, y), 9.0); dusk = mix(body, vec3(.30, .14, .30), (.10 + .55 * tone) * smoothstep(70.0, 4.0, y)) + vec3(.015, .03, .06) * tone; }
    if (drawn) dusk += vec3(.05, .05, .09) * step(.0, sin((q.x + q.y * .6) * 3.2 + h * 9.0) - .72) * near; // a slant of sky in the glass
    float cover = inner * (1.0 - bars * near); col = mix(col, dusk, cover);
    float on = step(1.0 - lit, h), blind = open.y * (1.0 - 1.3 * step(.55, h2) * fract(h2 * 7.0)), drawnBlind = step(blind, q.y);
    vec3 warm = mix(vec3(.95, .40, .14), vec3(1.0, .72, .32), h2); if (h2 > .93) warm = vec3(.45, .55, .95); // somebody watches television
    vec3 lamp = warm * cover * on * mix(1.05, .72, f.y) * mix(1.0, .62, drawnBlind * near);

    // Balconies: a pale slab and a rail across the bay.
    float porch = (m > 7.5 || m > 5.5 && m < 6.5 && r3 > .5 || m > 1.5 && m < 2.5 && T > 13.0) && L > 9.0 ? step(.5, hash(vec3(id.x, side, 77.0))) * has * step(1.0, id.y + 1.0 - street) : 0.0;
    if (porch > .5) {
      float lo = (f.y) * high, half1 = step1 * .5 - .25, inside = smoothstep(half1 + w.x, half1 - w.x, abs(at.x)), slab = inside * between(lo, .0, .24, w.y), rail = inside * between(lo, .24, 1.25, w.y);
      vec3 fence = m > 7.5 ? vec3(.17, .18, .30) : vec3(.12, .11, .19); float rods = m > 7.5 ? .75 : mix(.45, step(.5, fract(at.x / .22)), near * step(w.x, .08));
      col = mix(col, fence, rail * rods); lamp *= 1.0 - rail * rods * .7; col = mix(col, trim * 1.15, slab); lamp *= 1.0 - slab; if (drawn) col = mix(col, vec3(.60, .58, .80), inside * between(lo, 1.20, 1.25 + .1 * fat, w.y));
    }

    // Top: a cornice with brackets on old buildings, a plain edge on new ones, snow along it.
    float up = y - (T - crown);
    if (m > 2.5 && m < 3.5 || m > 5.5) col = mix(col, trim, smoothstep(-w.y, w.y, up)), lamp *= smoothstep(w.y, -w.y, up);
    else if (up > -w.y) {
      vec3 paint = m < 2.5 && m > .5 || m < .5 && r2 < .3 ? pick(fract(r * 13.0), vec3(.42, .39, .50), vec3(.12, .20, .20), vec3(.26, .07, .09), vec3(.13, .12, .21)) : trim; float k = up / crown;
      vec3 c = k < .16 ? paint * 1.25 : k < .60 ? mix(paint * .72, paint * 1.15, m < 1.5 || m > 3.5 ? mix(.4, step(.55, fract(u / .8)), near) : 0.0) : paint * 1.2; col = mix(col, c, smoothstep(-w.y, w.y, up)); lamp *= smoothstep(w.y, -w.y, up);
    }
    col = mix(col, vec3(.60, .58, .80), smoothstep(T - .13 * fat - w.y, T - .13 * fat + w.y, y));

    // Far away the windows get smaller than a pixel: blend to their average instead of flickering.
    float far = smoothstep(.45, 1.0, max(w.x / step1, w.y / high) * 1.7), share = 4.0 * open.x * open.y / (step1 * high) * has;
    col = mix(col, mix(body, dusk, share), far); lamp = mix(lamp, vec3(1.0, .6, .26) * share * lit * .9, far);

    // Street level.
    if (ground > 0.0 && y < foot) {
      lamp = vec3(0.0); float v = y - B;
      if (shop > .5) {
        float shops = max(1.0, floor(L / 6.5 + .4)), unit = L / shops, s = floor(u / unit), x = (fract(u / unit) - .5) * unit, hs = hash(vec3(s + 300.0, seed, 9.0)), hc = hash(vec3(s + 310.0, seed, 4.0)), half2 = unit * .5 - .28;
        vec3 paint = hc < .2 ? vec3(.10,.17,.16) : hc < .4 ? vec3(.28,.065,.085) : hc < .6 ? vec3(.09,.10,.22) : hc < .8 ? vec3(.33,.20,.10) : vec3(.11,.095,.14); paint *= 1.0 + .5 * lift;
        float in1 = smoothstep(half2 + w.x, half2 - w.x, abs(x)); vec3 c = mix(col, paint, in1 * step(v, 3.75));
        float dx = x - (hs < .5 ? -1.0 : 1.0) * (half2 - .75), door = between(dx, -.48, .48, w.x) * between(v, .12, 2.6, w.y), win = smoothstep(half2 - .18 + w.x, half2 - .18 - w.x, abs(x)) * (1.0 - between(dx, -.68, .68, w.x)) * between(v, .72, 2.75, w.y);
        float glass = max(win, door), post = 1.0 - .85 * near * step(abs(fract(x / 1.6) - .5), .03) * win, open2 = step(.38, hs);
        vec3 light = mix(vec3(1.0, .62, .26), hc > .85 ? vec3(.85, .30, .48) : vec3(1.0, .74, .42), hc);
        c = mix(c, pane, glass * post); lamp = light * glass * post * open2 * mix(1.0, .70, v / 2.75);
        float goods = step(v, .95 + .75 * hash(vec3(floor(x / .55), s, seed))) * win; lamp *= 1.0 - .55 * goods * near; // shapes in the window
        float board = between(v, 2.95, 3.6, w.y) * in1; c = mix(c, paint * 1.7 + .02, board);
        c = mix(c, vec3(.60, .58, .80), between(v, 3.75, 3.92, w.y) * in1); col = v > 3.92 ? col : c;
      } else { // a stone base with tall openings
        float x = at.x, o = max(abs(x) - (step1 * .5 - .55), abs(v - 2.0) - 1.45), g1 = smoothstep(soft, -soft, o) * step(2.4, step1), hs = step(.6, hash(vec3(id.x, side, 51.0)));
        col = mix(col, mix(trim, pane, smoothstep(soft, -soft, o + .14)), g1); lamp = vec3(1.0, .66, .32) * smoothstep(soft, -soft, o + .14) * step(2.4, step1) * hs * (1.0 - .8 * near * step(abs(x), .05)) * .85;
        col = mix(col, trim, between(v, ground - .35, ground, w.y));
      }
    } else if (street > .5 && ground < .5 && m < 3.0 && L > 3.5 && y < B + 3.3) { // front doors: one in every third bay, up a step
      float door = step(.5, sin(id.x * 2.094 + floor(r3 * 3.0) * 2.094) * .5 + .5 + (cols < 2.5 ? 0.0 : -.2)); float v = y - B;
      if (door > .5) { float o = max(abs(at.x) - .62, abs(v - 1.55) - 1.25), g1 = smoothstep(soft, -soft, o - .16 * fat), g2 = smoothstep(soft, -soft, o); vec3 paint = pick(hash(vec3(id.x, side, 13.0)), vec3(.32, .07, .09), vec3(.07, .17, .20), vec3(.38, .22, .10), vec3(.10, .10, .24));
        float wipe = step(abs(at.x), max(open.x + .35, .8)); col = mix(col, body * .95, wipe * step(v, 3.2) * step(.75, v)); lamp *= 1.0 - wipe; col = mix(col, trim, g1); col = mix(col, paint * (1.1 + .4 * lift), g2); float lightAbove = g2 * step(2.2, v); lamp += vec3(1.0, .66, .30) * lightAbove * .9 + vec3(.5, .3, .13) * between(at.x, -.32, .32, w.x) * between(v, 1.2, 2.0, w.y) * .8;
      }
    }
    if (toy) { float edge = min(u, L - u); col *= 1.0 - .30 * smoothstep(.16 + w.x, .16 - w.x, edge) * near; }
    glow += lamp; return col;
  }
`;
