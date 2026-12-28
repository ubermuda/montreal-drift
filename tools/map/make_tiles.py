"""Plain city description -> binary tiles for the game. Knows nothing about data sources.

Usage: make_tiles.py CITY.json OUT_DIR

One tile is one mesh: ground, snowbanks and buildings together, so one draw call.
The layout of a tile file is documented in src/city/format.js, which reads it.
"""
import json, math, os, struct, sys
import mapbox_earcut as earcut
import numpy as np
from import_osm import bounds
from pyproj import Transformer
from shapely import STRtree, prepare
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import linemerge, unary_union

UNIT = 64  # steps per metre
ROAD, WALK, SNOW, PARK, PLAZA, BANK, ICE, KERB = range(8)
STYLE = {'brick': 16, 'office': 17, 'glass': 18, 'stone': 19, 'bungalow': 20, 'house': 21}
CONIFER, BARE, LIT, LAMP, SIGNAL, HYDRANT, CONE, METRO, CAR = range(9)

def flat(g, kind):
    """All parts of one dimension (Polygon or LineString) in any geometry."""
    if g.is_empty: return []
    if g.geom_type == kind: return [g]
    return [p for q in getattr(g, 'geoms', []) for p in flat(q, kind)]

def noise(*v):  # steady pseudo-random 0..1
    n = 2166136261
    for x in v:
        for b in struct.pack('<q', round(x * 8)): n = (n ^ b) * 16777619 & 0xffffffff
    n = (n ^ n >> 15) * 2246822519 & 0xffffffff
    return ((n ^ n >> 13) & 0xffffff) / 0x1000000

def triangulate(rings):
    pts = np.array([p for r in rings for p in r], dtype=np.float64)
    return pts, earcut.triangulate_float64(pts, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3)

def oriented(p):
    r = [list(q.coords)[:-1] for q in (p.exterior, *p.interiors)]
    area = lambda q: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1]))
    return [q if (area(q) > 0) == (i == 0) else q[::-1] for i, q in enumerate(r)]

class Mesh:
    def __init__(self): self.v, self.i = [], []
    def point(self, x, y, up, kind, seed): self.v.append((x, up, -y, seed | kind << 8)); return len(self.v) - 1
    def cap(self, rings, up, kind, seed, down=False):
        pts, tris = triangulate(rings)
        at = [self.point(x, y, up, kind, seed) for x, y in pts]
        self.faces(pts, tris, at, down)
    def faces(self, pts, tris, at, down=False):
        for a, b, c in tris:
            if ((pts[b] - pts[a])[0] * (pts[c] - pts[a])[1] - (pts[b] - pts[a])[1] * (pts[c] - pts[a])[0] > 0) == down: b, c = c, b
            self.i += [at[a], at[b], at[c]]
    def prism(self, rings, base, top, kind, seed):
        pts, tris = triangulate(rings)
        # Walls and roof share corners: the shader works out flat normals itself.
        low = [self.point(x, y, base, kind, seed) for x, y in pts]
        high = [self.point(x, y, top, kind, seed) for x, y in pts]
        self.faces(pts, tris, high)
        if base > 2.5: self.faces(pts, tris, low, True)
        s = 0
        for r in rings:
            for k in range(len(r)):
                a, b = s + k, s + (k + 1) % len(r)
                # Both triangles end on the same corner: the shader measures windows from it.
                self.i += [low[b], high[b], low[a], high[b], high[a], low[a]]
            s += len(r)
    def ridge(self, line, half, height, kind):
        n = max(1, round(line.length / 5)); p = [line.interpolate(k / n, normalized=True) for k in range(n + 1)]
        p = [(q.x, q.y) for q in p]; rows = []
        for k, (x, y) in enumerate(p):
            a, b = p[max(0, k - 1)], p[min(n, k + 1)]; d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
            nx, ny = -(b[1] - a[1]) / d * half, (b[0] - a[0]) / d * half
            up = 0.02 if k in (0, n) else height * (0.55 + 0.9 * noise(x, y)); w = 0.8 + 0.5 * noise(y, x)
            rows.append([self.point(x + nx * w, y + ny * w, 0, kind, 0), self.point(x, y, up, kind, 0), self.point(x - nx * w, y - ny * w, 0, kind, 0)])
        for (l, m, r), (l2, m2, r2) in zip(rows, rows[1:]):
            self.i += [r, r2, m2, r, m2, m, m, m2, l2, m, l2, l]

def style(b, g, suburb):
    tall = b['top']; n = noise(b['seed'], 3)
    if suburb and tall < 9 and g.area < 330 and b['use'] in ('home', 'other'): return STYLE['bungalow'] if tall < 6 else STYLE['house']
    if b['use'] == 'stone': return STYLE['stone']
    if b['use'] == 'home': return STYLE['brick'] if tall < 45 or n < 0.5 else STYLE['office']
    if tall > 55: return STYLE['glass'] if n < 0.45 else STYLE['office']
    if b['use'] == 'office': return STYLE['office'] if n < 0.6 else STYLE['stone']
    return STYLE['brick'] if n < 0.65 else STYLE['stone']

def landmarks(city, project):
    """Buildings with a hand-made model (src/city/landmarks.js): where each stands, which way it faces, and its outline seen from there.

    A model faces its own +x, with +z to its right. `facing` in the area file is a rough direction in degrees, 0 = east, 90 = north;
    a mapped building snaps it to the nearest side of its outline, unless `at` says where its model has its middle. Without a mapped building, `at` and `size` (or `outline`) say where to put it, and `replaces` names the mapped buildings to leave out.
    """
    out, replaced, extra = [], set(), []
    for model, m in city['area'].get('landmarks', {}).items():
        if m.get('later'): print(f'{model}: marked "later", left out'); continue # modelled, but outside the map for now
        a = math.radians(m['facing']); foot = None
        if 'building' in m:
            foot = max((Polygon(b['rings'][0]) for b in city['buildings'] if b['id'] == m['building'] and b['base'] < 2), key=lambda g: g.area, default=None)
            assert foot is not None, f'{model}: no building {m["building"]} on the ground in the map data'
            box_ = foot.minimum_rotated_rectangle; cx, cy = box_.centroid.coords[0]; q = list(box_.exterior.coords)
            side = math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]); a = side + round((a - side) / (math.pi / 2)) * math.pi / 2
            if 'at' in m: a = math.radians(m['facing']); x, y = project(*m['at'][::-1]); cx, cy = x - city['origin'][0], y - city['origin'][1]
            if not m.get('keep'): replaced.add(m['building'])
        else:
            lat, lon = m['at']; x, y = project(lon, lat); cx, cy = x - city['origin'][0], y - city['origin'][1]
        c, s = math.cos(a), math.sin(a)
        if 'replaces' in m: replaced.update(m['replaces'] if isinstance(m['replaces'], list) else [m['replaces']])
        if 'outline' in m: # drawn by hand, seen from the model: [front, right] in metres
            foot = Polygon([(cx + c * f + s * r, cy + s * f - c * r) for f, r in m['outline']]); extra.append(foot)
        elif 'size' in m:
            h, w = m['size'][0] / 2, m['size'][1] / 2
            foot = Polygon([(cx + c * f + s * r, cy + s * f - c * r) for f, r in ((-h, -w), (h, -w), (h, w), (-h, w))]); extra.append(foot)
        ring = [] if foot is None else [[round((x - cx) * c + (y - cy) * s, 2), round((x - cx) * s - (y - cy) * c, 2)] for x, y in oriented(foot)[0]]
        out.append({'model': model, 'x': round(cx, 2), 'z': round(-cy, 2), 'turn': round(a % math.tau, 4), 'ring': ring})
        for more in m.get('solids', []): extra.append(Polygon([(cx + c * f + s * r, cy + s * f - c * r) for f, r in more])) # what else can be hit
        if 'heights' in m: # the building is drawn from its measured blocks: [from, to, outline], each with a skin of its own
            ids = [m['building'], *m.get('with', [])]; replaced.update(ids); blocks = []
            for b in city['buildings']:
                if b['id'] not in ids or b['top'] - b['base'] < 1: continue
                for g in flat(Polygon(b['rings'][0]).buffer(0).simplify(0.35), 'Polygon'):
                    if g.area > 4: blocks.append([b['base'], b['top'], [[round((x - cx) * c + (y - cy) * s, 1), round((x - cx) * s - (y - cy) * c, 1)] for x, y in oriented(g)[0]]])
            k = m['heights'] / max(b[1] for b in blocks) if m['heights'] else 1 # 0: keep the measured heights
            out[-1]['blocks'] = [[round(b * k, 1), round(t * k, 1), g] for b, t, g in blocks]
    return out, replaced, extra

def in_rows(g, frames):
    """The part of g inside each tile, cutting whole rows first: much faster than one tile at a time."""
    out = {}
    for row in sorted({k[1] for k in frames}):
        mine = {k: f for k, f in frames.items() if k[1] == row}; strip = g.intersection(unary_union(list(mine.values())).envelope)
        for k, f in mine.items(): out[k] = strip.intersection(f)
    return out

def props(city, road, solid, ice, wood):
    """Street furniture and trees: (type, variant, turn 0..1, scale, x, y)."""
    out = []; blocked = lambda p: road.contains(p) or len(near.query(p, 'intersects')) > 0 or ice.contains(p)
    near = STRtree(solid); prepare(road); prepare(ice)
    named = [s for s in city['streets'] if s['kind'] != 'service']
    festive = unary_union([LineString(s['line']).buffer(s['width'] / 2 + 9) for s in named if s['name'] in city['area'].get('festive', [])])
    plazas = unary_union([Polygon(r[0], r[1:]).buffer(0) for r in city['plaza']])
    prepare(festive); prepare(plazas); mapped = STRtree([Point(x, y) for x, y, _ in city['trees']]); trees = [(x, y, n, False) for x, y, n in city['trees']]
    # Woods are mapped as areas, not tree by tree. Fill them, thickest along the paths, where they are seen.
    side = road.buffer(28)
    prepare(side)
    for w in flat(wood, 'Polygon'):
        x0, y0, x1, y1 = w.bounds; prepare(w)
        for i in range(int(x0 // 9), int(x1 // 9) + 1):
            for j in range(int(y0 // 9), int(y1 // 9) + 1):
                x, y = (i + 0.1 + 0.8 * noise(i, j, 1)) * 9, (j + 0.1 + 0.8 * noise(i, j, 2)) * 9; p = Point(x, y)
                if w.contains(p) and len(mapped.query(p, 'dwithin', 5)) == 0 and road.distance(p) > 2 and noise(i, j, 3) < (0.75 if side.contains(p) else 0.22):
                    trees.append((x, y, noise(i, j, 4) < 0.3, True))
    for x, y, needles, wild in trees:
        p = Point(x, y)
        if blocked(p): continue
        if wild: out.append((CONIFER if needles else BARE, 0, noise(x, 5), 0.8 + 0.6 * noise(y, 9), x, y)); continue
        lit = festive.contains(p) or plazas.contains(p) or noise(x, y) < 0.12
        out.append((CONIFER if needles or noise(y, x) < 0.12 else LIT if lit else BARE, 0, noise(x, 5), 0.8 + 0.5 * noise(y, 9), x, y))
    junctions = STRtree([Point(p) for p in city['junctions']])
    clear = lambda p, r: len(junctions.query(p, 'dwithin', r)) == 0
    placed = {}  # lamps, by 14 m square
    spare = lambda p: all(p.distance(q) > 14 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in placed.get((p.x // 14 + i, p.y // 14 + j), []))
    wide = [LineString(o['line']).buffer(o['width'] / 2 + 1) for o in named]; crossing = STRtree(wide)
    def along(s, every, offset, first=0.5):
        line = LineString(s['line']); d = every * first
        while d < line.length:
            a, b = line.interpolate(max(0, d - 1)), line.interpolate(min(line.length, d + 1)); p = line.interpolate(d)
            h = math.hypot(b.x - a.x, b.y - a.y) or 1; ux, uy = (b.x - a.x) / h, (b.y - a.y) / h
            for side in (1, -1): yield d, side, Point(p.x - uy * offset * side, p.y + ux * offset * side), math.atan2(uy, ux)
            d += every
    turn = lambda a: (a / math.tau) % 1
    for s in named:
        for d, side, p, a in along(s, 26, s['width'] / 2 + 1.7):
            if (round(d / 26 - 0.5) % 2 == 0) == (side > 0) and not blocked(p) and spare(p):
                placed.setdefault((p.x // 14, p.y // 14), []).append(p); out.append((LAMP, 0, turn(a - math.pi / 2 * side), 1, p.x, p.y))
        for d, side, p, a in along(s, 95, s['width'] / 2 + 1.9, 0.33):
            if side > 0 and s['kind'] != 'raceway' and not blocked(p): out.append((HYDRANT, 0, turn(a), 1, p.x, p.y))
        if s['kind'] in ('residential', 'tertiary', 'unclassified') and s['width'] > 8.5 and not s.get('bridge'):
            # Not on a crossing street, nor in the driving lanes of another piece of the same street.
            clash = lambda p: any(named[i]['name'] != s['name'] or LineString(named[i]['line']).distance(p) < named[i]['width'] / 2 - 1.3 for i in crossing.query(p, 'intersects'))
            path = LineString(s['line']); way = lambda d: (lambda p, q: math.atan2(q.y - p.y, q.x - p.x))(path.interpolate(max(0, d - 2)), path.interpolate(min(path.length, d + 2)))
            straight = lambda d: math.cos(way(max(0, d - 6)) - way(min(path.length, d + 6))) > 0.95  # cars cut the corner on a sharp bend
            for d, side, p, a in along(s, 6.4, s['width'] / 2 - 1.1):
                if straight(d) and noise(p.x, p.y) < 0.4 and clear(p, 15) and not clash(p) and road.contains(p) and len(near.query(p.buffer(2), 'intersects')) == 0:
                    out.append((CAR, int(noise(p.y, p.x) * 250), turn(a if side < 0 or s['oneway'] else a + math.pi), 1, p.x, p.y))
    # Traffic lights: one per corner of each junction that has them.
    if city['signals']:
        kerbs = STRtree(kerb := flat(road.buffer(1.2).boundary, 'LineString')); middles = STRtree([LineString(s['line']) for s in named])
        for spot in flat(unary_union([Point(p).buffer(13) for p in city['signals']]), 'Polygon'):
            c = MultiPoint([p for p in city['signals'] if spot.intersects(Point(p))]).centroid
            s = named[middles.nearest(c)]; line = LineString(s['line']); d = line.project(c)
            a, b = line.interpolate(max(0, d - 4)), line.interpolate(min(line.length, d + 4)); grid = math.atan2(b.y - a.y, b.x - a.x)
            ring = [q for l in [l for i in kerbs.query(c.buffer(32)) for l in flat(kerb[i].intersection(c.buffer(32)), 'LineString')] for q in (l.interpolate(k) for k in np.arange(0, l.length, 1.0))]
            for k in range(4):
                corner = [q for q in ring if int(((math.atan2(q.y - c.y, q.x - c.x) - grid) % math.tau) / (math.pi / 2)) == k]
                q = min(corner, key=c.distance, default=None)
                if q is not None and c.distance(q) < 26 and not blocked(q): out.append((SIGNAL, k, turn(grid + k * math.pi / 2), 1, q.x, q.y))
    rim = road.buffer(2).boundary
    for x, y, _ in city['metro']:
        p = Point(x, y)
        if road.contains(p) or len(near.query(p, 'intersects')): # entrance doors sit inside buildings: bring the sign out to the kerb
            q = rim.interpolate(rim.project(p)); p = q if q.distance(p) < 30 else None
        if p is not None and not blocked(p) and all(o[0] != METRO or math.hypot(o[4] - p.x, o[5] - p.y) > 12 for o in out): out.append((METRO, 0, noise(x, y), 1, p.x, p.y))
    for r in city['construction']:
        ring = Polygon(r[0]).buffer(0.8).exterior
        for d in np.arange(0, ring.length, 3.5):
            p = ring.interpolate(d)
            if len(near.query(p, 'intersects')) == 0 and road.distance(p) < 12: out.append((CONE, 0, noise(d, 1), 1, p.x, p.y))
    return out

def kerbs(city, taken):
    """Striped kerbs on both sides of a race track wherever it bends: [red pieces, white pieces]."""
    tracks = [s for s in city['streets'] if s['kind'] == 'raceway']
    if not tracks: return Polygon(), Polygon()
    out = [], []; whole = linemerge([LineString(s['line']) for s in tracks]); half = tracks[0]['width'] / 2
    for l in flat(whole, 'LineString'):
        at = lambda d: l.interpolate(min(l.length, max(0, d))); way = lambda d: math.atan2(at(d + 9).y - at(d - 9).y, at(d + 9).x - at(d - 9).x)
        for k in range(int(l.length // 2.5)):
            d = (k + 0.5) * 2.5; a = way(d); bend = (way(d + 9) - way(d - 9) + math.pi) % math.tau - math.pi
            if abs(bend) < 0.14: continue
            p, q = at(d - 1.25), at(d + 1.25); nx, ny = -math.sin(a), math.cos(a)
            for side in (1, -1):
                i, o = side * half, side * (half + 1.3)
                out[k % 2].append(Polygon([(p.x + nx * i, p.y + ny * i), (q.x + nx * i, q.y + ny * i), (q.x + nx * o, q.y + ny * o), (p.x + nx * o, p.y + ny * o)]).buffer(0))
    red = unary_union(out[0]).difference(taken); return red, unary_union(out[1]).difference(unary_union([taken, red]))

def main(source, out_dir):
    city = json.load(open(source)); area = city['area']; size = area['tile']; west, south, east, north = bounds(area); frame = box(west, south, east, north)
    line = lambda s: LineString(s['line'])
    road = unary_union([line(s).buffer(s['width'] / 2, quad_segs=4, cap_style='round' if s['kind'] != 'service' else 'flat') for s in city['streets']])
    road = road.buffer(3, quad_segs=3).buffer(-3, quad_segs=3).simplify(0.12)  # rounds the inside of corners
    main_road = unary_union([line(s).buffer(s['width'] / 2) for s in city['streets'] if s['kind'] not in ('service', 'raceway')])
    track = unary_union([line(s).buffer(s['width'] / 2) for s in city['streets'] if s['kind'] == 'raceway'])
    shapes = lambda key: unary_union([Polygon(r[0], r[1:]).buffer(0) for r in city[key]])
    red, white = kerbs(city, road); kerb = unary_union([red, white])
    walk = main_road.buffer(3.6, quad_segs=2).difference(road).simplify(0.1).difference(unary_union([kerb, track.buffer(4)]))
    plaza = shapes('plaza').difference(unary_union([road, walk, kerb])); ice = shapes('water').difference(unary_union([road, walk, kerb, plaza])); wood = shapes('wood').difference(ice)
    park = unary_union([shapes('green'), wood]).difference(unary_union([road, walk, kerb, plaza, ice]))
    # Ploughed snow along the kerbs, open at junctions and driveways.
    gaps = unary_union([Point(p).buffer(15) for p in city['junctions']] + [line(s).buffer(4.5) for s in city['streets'] if s['kind'] == 'service'])
    bank = road.buffer(0.75, quad_segs=2).boundary.simplify(0.1).difference(unary_union([gaps, kerb.buffer(1)])).intersection(unary_union([main_road, track]).buffer(1.5))
    volumes = [(b, Polygon(b['rings'][0], b['rings'][1:]).buffer(0)) for b in city['buildings']]
    project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    marks, replaced, extra = landmarks(city, project)
    volumes += [({'id': None, 'seed': 0, 'base': 0, 'top': 0}, g) for g in extra]; replaced.add(None)  # solid, but drawn by the model
    # Corners are stored as 16-bit numbers, about 500 m either way from the tile's centre. Cut anything longer along the tile grid.
    whole, volumes = volumes, []
    for b, g in whole:
        x0, y0, x1, y1 = g.bounds
        if max(x1 - x0, y1 - y0) < 350: volumes.append((b, g)); continue
        for i in range(math.floor(x0 / size), math.floor(x1 / size) + 1):
            for j in range(math.floor(y0 / size), math.floor(y1 / size) + 1):
                volumes += [(b, p) for p in flat(g.intersection(box(i * size, j * size, (i + 1) * size, (j + 1) * size)), 'Polygon') if p.area > 1]
    solid = [g for b, g in volumes if b['base'] < 2]
    things = [t for t in props(city, road, solid, ice, wood) if west < t[4] < east and south < t[5] < north]
    os.makedirs(out_dir, exist_ok=True)
    for f in os.listdir(out_dir):
        if f.endswith('.tile'): os.remove(os.path.join(out_dir, f))
    manifest = {'name': area['name'], 'attribution': city['attribution'], 'tileSize': size, 'unit': UNIT, 'labels': [], 'landmarks': marks, 'tiles': []}
    for text, (lat, lon) in area.get('labels', {}).items():
        x, y = project(lon, lat); manifest['labels'].append([text, round(x - city['origin'][0]), round(city['origin'][1] - y)])
    cols, rows = area['tiles']
    def sorted_by_tile(items, xy):
        out = {}
        for i in items:
            x, y = xy(i); out.setdefault((min(cols - 1, max(0, int((x - west) // size))), min(rows - 1, max(0, int((y - south) // size)))), []).append(i)
        return out
    frames = {(c, r): box(west + size * c, south + size * r, west + size * (c + 1), south + size * (r + 1)) for r in range(rows) for c in range(cols)}
    if 'only' in area: wanted = set(map(tuple, area['only'])); frames = {k: f for k, f in frames.items() if (round(west / size) + k[0], round(south / size) + k[1]) in wanted}
    layers = [(in_rows(g, frames), k) for g, k in [(road, ROAD), (walk, WALK), (plaza, PLAZA), (park, PARK), (ice, ICE), (red, KERB), (white, KERB)]]; banks_in = in_rows(bank, frames)
    # By its middle; where that lies in another area's tile, the nearest of ours, as nobody else has this building.
    def home(v):
        x, y = v[1].centroid.coords[0]; k = (int((x - west) // size), int((y - south) // size))
        if k not in frames: k = min(frames, key=lambda f: (west + size * (f[0] + .5) - x) ** 2 + (south + size * (f[1] + .5) - y) ** 2)
        return west + size * (k[0] + .5), south + size * (k[1] + .5)
    volumes_in = sorted_by_tile([v for v in volumes if not v[0].get('near')], home); things_in = sorted_by_tile(things, lambda t: t[4:6])
    places_in = sorted_by_tile([p for p in city['places'] if west < p[2] < east and south < p[3] < north], lambda p: p[2:4])
    lines = [line(s) for s in city['streets']]; line_tree = STRtree(lines)
    totals = np.zeros(4, int)
    for row in range(rows):
        for col in range(cols):
            at = (col, row)
            if at not in frames: continue
            frame = frames[at]; cx, cy = west + size * (col + .5), south + size * (row + .5)
            mesh = Mesh(); feet = []; top = 5
            def ground(g, kind, seed=0):
                for p in flat(g, 'Polygon'):
                    if p.area > 0.05: mesh.cap(oriented(p), 0, kind, seed)
            cut = [(g[at], k) for g, k in layers]
            for n, (g, k) in enumerate(cut): ground(g, k, int(n == len(cut) - 1))  # the last layer is the white half of the kerbs
            ground(frame.difference(unary_union([g for g, _ in cut])), SNOW)
            banks = banks_in[at]; banks = linemerge(banks) if banks.geom_type == 'MultiLineString' else banks
            for l in flat(banks, 'LineString'):
                if l.length > 4: mesh.ridge(l, 0.75, 0.5, BANK)
            here = 0
            for b, g in volumes_in.get(at, []):
                here += 1; top = max(top, b['top'])
                for p in flat(g, 'Polygon'):
                    rings = oriented(p)
                    if b['id'] not in replaced: mesh.prism(rings, b['base'], b['top'], style(b, g, 'only' in area), b['seed'])
                    if b['base'] < 2: feet += rings
            items = things_in.get(at, [])
            def fit(v):
                n = round(v * UNIT); assert -32768 <= n <= 32767, f'{v:.0f} m does not fit in tile {at}'
                return n
            verts = np.array([(fit(x - cx), fit(u), fit(z + cy), m if m < 32768 else m - 65536) for x, u, z, m in mesh.v], '<i2')
            index = np.array(mesh.i, '<u4' if len(verts) > 65535 else '<u2')
            near = frame.buffer(20); streets = []
            for i in sorted(line_tree.query(near)):
                s = city['streets'][i]
                for l in flat(lines[i].intersection(near), 'LineString'):
                    streets.append([s['name'], s['kind'], s['width'], [round(v, 1) for x, y in l.coords for v in (x, -y)]])
            info = json.dumps({'streets': streets, 'places': [[n, k, round(x, 1), round(-y, 1)] for n, k, x, y in places_in.get(at, [])]},
                              ensure_ascii=False, separators=(',', ':')).encode()
            corners = [p for r in feet for p in r]
            head = struct.pack('<4s7I', b'CTY1', len(verts), len(index), index.itemsize, len(items), len(feet), len(corners), len(info))
            pad = lambda b: b + b'\0' * (-len(b) % 4)
            body = pad(verts.tobytes()) + pad(index.tobytes()) \
                + b''.join(struct.pack('<4B2h', t, v, int(r * 256) % 256, min(255, round(sc * 100)), fit(x - cx), fit(-y + cy)) for t, v, r, sc, x, y in items) \
                + pad(struct.pack(f'<{len(feet)}H', *map(len, feet))) + struct.pack(f'<{2 * len(corners)}h', *(v for x, y in corners for v in (fit(x - cx), fit(-y + cy)))) + info
            name = f'{round(west / size) + col}_{round(south / size) + row}.tile'  # counted from the origin, so a bigger map renames nothing
            with open(os.path.join(out_dir, name), 'wb') as f: f.write(head + body)
            manifest['tiles'].append({'file': name, 'x': cx, 'z': -cy, 'top': round(top, 1)})
            totals += (len(verts), len(index) // 3, len(items), here)
    # Start on a long straight of the chosen street, as near the middle as possible.
    starts = []
    for s in city['streets']:
        if s['name'] and s['name'] == area.get('spawn'):
            for (ax, ay), (bx, by) in zip(s['line'], s['line'][1:]):
                d = math.hypot(bx - ax, by - ay); mx, my = (ax + bx) / 2, (ay + by) / 2
                if d > 25: starts.append((math.hypot(mx, my), mx, -my, math.atan2(-(bx - ax), by - ay)))
    if starts: _, x, z, heading = min(starts); manifest['spawn'] = {'x': round(x, 1), 'z': round(z, 1), 'heading': round(heading, 4)}
    json.dump(manifest, open(os.path.join(out_dir, 'map.json'), 'w'), ensure_ascii=False, indent=1)
    print('%d vertices, %d triangles, %d props, %d building volumes' % tuple(totals))
    kinds = np.bincount([t[0] for t in things], minlength=9); print(dict(zip('conifer bare lit lamp signal hydrant cone metro car'.split(), kinds.tolist())))

if __name__ == '__main__': main(*sys.argv[1:3])
