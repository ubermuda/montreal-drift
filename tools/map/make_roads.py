"""Plain city description -> the road network that traffic drives on. Knows nothing about data sources.

Usage: make_roads.py CITY.json OUT_DIR

One file for each square kilometre, named after its south-west corner in kilometres from the origin: 0_-2.json.
It holds the junctions in that square and every road that runs through it or touches one of them, so a road between two squares is in both.
Coordinates are the game's: metres, +x east, +z south.
  junctions  number: [x, z, has traffic lights 0/1, bearing of its main road in radians (0 = along +x)]
  roads      number: { name, kind, from, to, line: [x, z, ...], lanes: [[direction, offset], ...] }
             from/to are junction numbers, or -1 where the road leaves the map.
             direction 1 follows the line, -1 runs against it. offset is metres to the right of
             the line, as seen by that lane's driver. Lanes are listed from the kerb inwards.
"""
import json, math, os, sys
from collections import defaultdict
from import_osm import cover
from shapely import STRtree, prepare
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import substring, unary_union

RANK = {'motorway': 5, 'trunk': 5, 'primary': 4, 'secondary': 3, 'tertiary': 2, 'residential': 1, 'unclassified': 1, 'living_street': 0}
PARKED = ('residential', 'tertiary', 'unclassified')  # make_tiles.py puts parked cars on these when wider than 8.5 m
NEAR = 26       # junctions joined by a shorter street than this act as one, such as both halves of a boulevard
BEYOND = 140    # metres that traffic keeps going past the edge of the map, into the fog
SHORT = 10      # shortest stretch of road left between two junctions

def length(p): return sum(math.dist(a, b) for a, b in zip(p, p[1:]))

def space(road):
    """From the middle to the kerb or the parked cars."""
    return road['width'] / 2 - (2.2 if road['kind'] in PARKED and road['width'] > 8.5 else 0.4)

def lanes(road):
    """Quiet streets get one lane a side, kept right, so there is always room to pass."""
    kind, width, oneway = road['kind'], road['width'], road['oneway']
    room = road.get('room', space(road))
    if RANK[kind] <= 2:
        off = min(1.75, room - 1.25)
        return [[1, round(off, 2)]] + ([] if oneway else [[-1, round(off, 2)]])
    span = 2 * room if oneway else room
    n = max(1, int(span // 3.1)); w = span / n
    offsets = [round(room - w * (k + 0.5), 2) for k in range(n)]
    return [[1, o] for o in offsets] + ([] if oneway else [[-1, o] for o in offsets])

def main(source, out_dir):
    city = json.load(open(source)); area = city['area']; frame = cover(area).buffer(-0.5, join_style='mitre'); rim = frame.boundary; prepare(frame); prepare(rim)
    # Pieces of street inside the map. Where one is cut, its new end is on the edge and nothing meets it there.
    pieces = []
    for s in city['streets']:
        if s['kind'] in ('service', 'raceway'): continue
        cut = LineString(s['line']).intersection(frame)
        for l in getattr(cut, 'geoms', [cut]):
            if l.geom_type == 'LineString' and l.length > 0.5: pieces.append({**s, 'pts': [(round(x, 2), round(y, 2)) for x, y in l.coords]})
    ends = {p for s in pieces for p in (s['pts'][0], s['pts'][-1])}; cut_off = {p for p in ends if rim.distance(Point(p)) < 0.1}; edge = cut_off.__contains__

    uses = defaultdict(int)
    for s in pieces:
        for i, p in enumerate(s['pts']): uses[p] += 1 if i in (0, len(s['pts']) - 1) else 2
    roads = []
    for s in pieces:
        run = [s['pts'][0]]
        for i, p in enumerate(s['pts'][1:], 1):
            run.append(p)
            if uses[p] > 2 or i == len(s['pts']) - 1: roads.append({k: s[k] for k in ('name', 'kind', 'width', 'oneway')} | {'pts': run}); run = [p]

    # No driving through buildings, nor into a dead end that has no way out.
    solid = STRtree([Polygon(b['rings'][0], b['rings'][1:]).buffer(0) for b in city['buildings'] if b['base'] < 3])
    def fits(r):  # is there room for a car in every lane?
        line = LineString(r['pts']); paths = [line.offset_curve(-way * off).buffer(0.95) for way, off in lanes(r)]
        return not any(p.intersection(solid.geometries[i]).area > 0.05 for p in paths for i in solid.query(p))
    tight = [r for r in roads if not fits(r)]; roads = [r for r in roads if fits(r)]
    dropped = 0
    while True:
        out, touching = defaultdict(int), defaultdict(int)
        for r in roads:
            for p, leaves in ((r['pts'][0], True), (r['pts'][-1], not r['oneway'])): out[p] += leaves; touching[p] += 1
        stuck = lambda p: not edge(p) and (out[p] == 0 or touching[p] == 1)
        keep = [r for r in roads if not (stuck(r['pts'][-1]) or (not r['oneway'] and stuck(r['pts'][0])))]
        if len(keep) == len(roads): break
        dropped += len(roads) - len(keep); roads = keep

    # Join pieces that simply carry on into each other. The narrower width wins, so lanes stay on the road.
    at = defaultdict(list)
    for r in roads:
        at[r['pts'][0]].append(r); at[r['pts'][-1]].append(r)
    look = list(at); gone = set()
    while look:
        p = look.pop(); met = at[p]
        if len(met) != 2 or met[0] is met[1]: continue
        a, b = met
        if a['oneway'] != b['oneway'] or (a['width'] != b['width'] and min(length(a['pts']), length(b['pts'])) > 45): continue
        if a['pts'][-1] != p: a, b = b, a
        if not a['oneway']:
            if a['pts'][-1] != p: a['pts'].reverse()
            if b['pts'][0] != p: b['pts'].reverse()
        if a['pts'][-1] != p or b['pts'][0] != p: continue
        big = max(a, b, key=lambda r: length(r['pts'])); gone |= {id(a), id(b)}
        one = {**big, 'width': min(a['width'], b['width']), 'room': min(r.get('room', space(r)) for r in (a, b)), 'pts': a['pts'] + b['pts'][1:]}
        for old, q in ((a, one['pts'][0]), (b, one['pts'][-1])): at[q] = [one if r is old else r for r in at[q]]; look.append(q)
        at[p] = []; roads += [a, b, one]  # a and b stay referenced, so that no new road gets their id
    seen = set(); roads = [r for r in roads if id(r) not in gone and not (id(r) in seen or seen.add(id(r)))]

    # Junctions, with close ones joined together.
    ends = sorted({p for r in roads for p in (r['pts'][0], r['pts'][-1]) if not edge(p)}); boss = {p: p for p in ends}
    def find(p):
        while boss[p] != p: p = boss[p]
        return p
    for r in sorted(roads, key=lambda r: length(r['pts'])):
        a, b = r['pts'][0], r['pts'][-1]
        if length(r['pts']) < NEAR and not edge(a) and not edge(b): boss[find(a)] = find(b)
    groups = defaultdict(list)
    for p in ends: groups[find(p)].append(p)
    number = {p: i for i, k in enumerate(groups) for p in groups[k]}
    inner = lambda r: not edge(r['pts'][0]) and not edge(r['pts'][-1]) and number[r['pts'][0]] == number[r['pts'][-1]] and length(r['pts']) < 60
    spots = []; signals = STRtree([Point(q) for q in city['signals']])
    for pts in groups.values():
        met = [r for r in roads if r['pts'][0] in pts or r['pts'][-1] in pts]; plain = len(met) == 2
        reach = [Point(p).buffer(3 if plain else max(r['width'] for r in met if p in (r['pts'][0], r['pts'][-1])) / 2 + 3.5) for p in pts]
        zone = unary_union(reach + [LineString(r['pts']).buffer(6) for r in met if inner(r)])
        x, y = (sum(v) / len(pts) for v in zip(*pts))
        lights = not plain and len(signals.query(zone.buffer(10), 'intersects')) > 0
        top = max(met, key=lambda r: (RANK[r['kind']], length(r['pts']))); a, b = top['pts'][0], top['pts'][-1]
        near = LineString(top['pts']); d = near.project(Point(x, y)); q, w = near.interpolate(max(0, d - 12)), near.interpolate(min(near.length, d + 12))
        spots.append({'x': x, 'y': y, 'zone': zone, 'lights': lights, 'bearing': math.atan2(-(w.y - q.y), w.x - q.x)})

    out = []
    for r in roads:
        if inner(r): continue
        line = LineString(r['pts']); a, b = r['pts'][0], r['pts'][-1]; cuts = [0, line.length]
        for k, p in enumerate((a, b)):
            if edge(p): continue
            rim = line.intersection(spots[number[p]]['zone'].boundary)
            at = [line.project(Point(q.coords[0])) for q in getattr(rim, 'geoms', [rim]) if not q.is_empty]
            if at: cuts[k] = min(at) if k == 0 else max(at)
        lead, tail = cuts[0], line.length - cuts[1]; left = min(SHORT, line.length * 0.5)
        if line.length - lead - tail < left: k = (line.length - left) / (lead + tail); lead *= k; tail *= k
        pts = list(substring(line, lead, line.length - tail).simplify(0.05).coords)
        def onward(p, q):  # as far as nothing stands there
            d = math.dist(p, q); far = BEYOND; at = lambda k: (q[0] + (q[0] - p[0]) / d * k, q[1] + (q[1] - p[1]) / d * k)
            while far > 10 and len(solid.query(LineString([q, at(far)]).buffer(12), 'intersects')): far -= 10
            return at(far)
        if edge(a): pts.insert(0, onward(pts[1], pts[0]))
        if edge(b): pts.append(onward(pts[-2], pts[-1]))
        out.append({'name': r['name'], 'kind': r['kind'], 'from': -1 if edge(a) else number[a], 'to': -1 if edge(b) else number[b],
                    'line': [round(v, 2) for x, y in pts for v in (x, -y)], 'lanes': lanes(r)})
    squares = defaultdict(lambda: {'junctions': {}, 'roads': {}}); square = lambda x, z: (math.floor(x / 1000), math.floor(-z / 1000))
    where = [square(s['x'], -s['y']) for s in spots]
    for i, s in enumerate(spots): squares[where[i]]['junctions'][i] = [round(s['x'], 1), round(-s['y'], 1), int(s['lights']), round(s['bearing'], 3)]
    for i, r in enumerate(out):
        l = LineString(list(zip(r['line'][::2], r['line'][1::2]))); way = [l.interpolate(d) for d in range(0, int(l.length), 50)]
        for k in {where[n] for n in (r['from'], r['to']) if n >= 0} | {square(p.x, p.y) for p in way}: squares[k]['roads'][i] = r
    os.makedirs(out_dir, exist_ok=True)
    for (i, j), part in squares.items(): json.dump(part, open(os.path.join(out_dir, f'{i}_{j}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    big = max(groups.values(), key=lambda g: max(math.dist(p, q) for p in g for q in g))
    print(f"traffic: {len(out)} roads, {sum(len(r['lanes']) for r in out)} lanes, {len(spots)} junctions ({sum(s['lights'] for s in spots)} with lights), "
          f"{len(tight)} pieces too tight and {dropped} dead ends left out, widest junction {max(math.dist(p, q) for p in big for q in big):.0f} m")

if __name__ == '__main__': main(*sys.argv[1:3])
