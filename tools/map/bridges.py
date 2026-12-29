"""Build the bridge sidecar without touching the city tiles or traffic graph.

uv run --with shapely --with pyproj tools/map/bridges.py /tmp/bridges.json
The argument is a cached Overpass response, downloaded if missing.
Geometry © OpenStreetMap contributors, ODbL. See README.md.
"""
import heapq
import struct
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

from pyproj import Transformer
from shapely import (STRtree, box, line_merge, union_all, constrained_delaunay_triangles,
                     delaunay_triangles, orient_polygons, prepare)
from shapely.geometry import LineString, MultiLineString, MultiPoint, Point, Polygon
from import_osm import STREETS, LANE, ask, number, origin

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'public/city'
QUERY = '[out:json][timeout:90];way[highway][bridge][bridge!=no](45.38,-74.01,45.73,-73.45);out body geom;'


def collect(raw):
    area = json.loads((ROOT / 'tools/map/areas/central.json').read_text())
    project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    ox, oy = origin(area)

    def xy(p):
        x, y = project(p['lon'], p['lat'])
        return round(x - ox, 2), round(oy - y, 2)

    tiles = json.loads((CITY / 'map.json').read_text())
    half = tiles['tileSize'] / 2
    frame = union_all([box(t['x']-half, t['z']-half, t['x']+half, t['z']+half) for t in tiles['tiles']])
    if not raw.exists():
        ask(QUERY, raw)
    source = json.loads(raw.read_text())
    if source.get('remark') or not source.get('elements'):
        raise ValueError(source.get('remark', 'Empty Overpass extract'))
    ways = []
    for w in sorted(source['elements'], key=lambda w: w['id']):
        t = w['tags']
        kind = t['highway'].removesuffix('_link')
        if kind not in STREETS or t.get('tunnel', 'no') != 'no' or t.get('covered') == 'yes' or t.get('indoor') == 'yes':
            continue
        if kind == 'service' and t.get('service') in ('parking_aisle', 'drive-through'):
            continue
        line = LineString([xy(p) for p in w['geometry']])
        if not frame.intersects(line):
            continue
        lanes = number(t.get('lanes')) or STREETS[kind]
        parking = 0 if kind in ('service', 'motorway', 'trunk') else 2.2 if t.get('oneway') == 'yes' and lanes > 2 else 4.4
        width = 4.5 if kind == 'service' else max(8, lanes * LANE + parking)
        # Preserve the bespoke Jacques-Cartier trusses. The eastern span past
        # the island is generated just like the other bridges.
        custom = t.get('name') == 'Pont Jacques-Cartier' and line.bounds[0] < 2751
        if custom:
            line = line.difference(box(-40000, -30000, 2751, 30000))
        cut = line.intersection(frame)
        for part in getattr(cut, 'geoms', [cut]):
            if part.geom_type != 'LineString' or part.length < 0.1:
                continue
            ways.append((part, w['id'], t.get('name', ''), round(width, 1), max(1, int(number(t.get('layer')) or 1))))
    return ways


def profiles(ways):
    # Only shared OSM vertices connect roads. A crossing of two line interiors
    # must never create a ramp or a common height.
    edges = defaultdict(dict)
    metadata = {}
    for line, osm, name, width, layer in ways:
        points = [(round(x, 2), round(z, 2)) for x, z in line.coords]
        for a, b in zip(points, points[1:]):
            if a == b:
                continue
            edges[a][b] = edges[b][a] = math.dist(a, b)
            metadata[a, b] = metadata[b, a] = osm, name, width, layer
    # Distance along the network to the nearest abutment, including branch
    # ramps. Adjacent ways then agree even when their names or widths change.
    def abutment(p):
        if len(edges[p]) != 2:
            return len(edges[p]) == 1
        # Two one-way carriageways can fan out from a shared ground node.
        # Break the hairpin there, e.g. Concorde and the island end of Jacques-Cartier.
        a, b = edges[p]
        return math.dist(a, b)**2 < edges[p][a]**2 + edges[p][b]**2

    queue = [(0, p) for p in edges if abutment(p)]
    heapq.heapify(queue)
    distance = {}
    while queue:
        d, p = heapq.heappop(queue)
        if p in distance:
            continue
        distance[p] = d
        for q, length in edges[p].items():
            if q not in distance:
                heapq.heappush(queue, (d + length, q))

    result = []
    remaining = set(edges)
    while remaining:
        todo = [min(remaining)]
        lines = []
        while todo:
            p = todo.pop()
            if p not in remaining:
                continue
            remaining.remove(p)
            for q in edges[p]:
                if q in remaining:
                    lines.append((p, q))
                    todo.append(q)
        merged = line_merge(MultiLineString(lines))
        paths = []
        runs = []
        for line in getattr(merged, 'geoms', [merged]):
            pts = list(line.coords)
            start = 0
            for i in range(1, len(pts)):
                if i == len(pts)-1 or abutment(pts[i]):
                    runs.append(pts[start:i+1])
                    start = i
        for pts in runs:
            info = [metadata[a, b] for a, b in zip(pts, pts[1:])]
            nodes = []
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                length = edges[a][b]
                # Include the crest even on a very short, two-node crossing.
                count = 2 * math.ceil(length / 32)
                if len(pts) > 2 and length < 12 and distance.get(a, 0) != distance.get(b, 0):
                    count = 1
                for k in range(count):
                    f = k / count
                    d = min(distance.get(a, 1000) + f * length, distance.get(b, 1000) + (1-f) * length)
                    nodes.append([round(a[0]+f*(b[0]-a[0]), 2), round(a[1]+f*(b[1]-a[1]), 2),
                                  round(d, 2), info[i][2], info[i][3]])
            nodes.append([*pts[-1], round(distance.get(pts[-1], 1000), 2), *info[-1][2:]])
            paths.append(dict(ways=sorted(set(m[0] for m in info)), name=max((m[1] for m in info), key=len), nodes=nodes))
        result.append(dict(paths=paths, roads=[]))
    return result


def heights(groups):
    """Same two planes per 50 m cell as elevation.js. Use the existing grid
    so that rebuilding the bridges never needs a fresh terrain download."""
    grid = (ROOT / 'src/city/montreal.bin').read_bytes()

    def terrain(x, z):
        u, v = (x + 32500)/50, (z + 23000)/50
        i, j = math.floor(u), math.floor(v)
        a, b = u-i, v-j
        sample = lambda offset: struct.unpack_from('<H', grid, 2*(i + 811*j + offset))[0]/4
        return (sample(0)*(1-max(a,b)) + sample(812)*min(a,b)
                + sample(1 if a > b else 811)*abs(a-b))

    for group in groups:
        # Keep stacked flyovers separate. Only dissolve adjoining roads when
        # the entire connected group is on one OSM layer.
        layers = {n[4] for path in group['paths'] for n in path['nodes']}
        joined = len(group['paths']) > 1 and len(layers) == 1
        targets, links = {}, defaultdict(set)
        for path in group['paths']:
            last = None
            for x, z, d, width, layer in path['nodes']:
                p = (x, z)
                # OSM layer describes order. Estimate 6.5 m per level and
                # allow a higher crown on long spans. Ease down at the ends.
                clearance = 6.5*layer + min(23, max(0, d-90)*0.035)
                targets[p] = max(targets.get(p, 0), terrain(x, z) + min(d*0.11, clearance))
                if last is not None:
                    links[p].add(last)
                    links[last].add(p)
                last = p

        if joined:
            # Parallel lanes on the same pavement also constrain one another.
            # Along-road distances alone can give adjacent lanes different crowns.
            points = list(targets)
            tree = STRtree([Point(p) for p in points])
            for p in points:
                for j in tree.query(Point(p), predicate='dwithin', distance=24):
                    links[p].add(points[j])

        # Limit the grade across layer changes and shared ramps, independent
        # of way order. Never cut through a hillside to achieve this limit.
        queue = [(h, p) for p, h in targets.items()]
        heapq.heapify(queue)
        while queue:
            h, p = heapq.heappop(queue)
            if targets[p] != h:
                continue
            for q in links[p]:
                cap = max(terrain(*q), h + 0.12*math.dist(p, q))
                if targets[q] > cap:
                    targets[q] = cap
                    heapq.heappush(queue, (cap, q))
        for path in group['paths']:
            for node in path['nodes']:
                node[4] = round(targets[tuple(node[:2])], 3)

        if joined:
            group['surface'] = pavement(group['paths'])


def pavement(paths):
    """One continuous mesh for branching decks. Include profile samples inside
    the outline so both the renderer and tyres can use the same triangles."""
    strips, ends, segments, samples = [], [], [], {}
    for path in paths:
        nodes = path['nodes']
        for x, z, _, _, y in nodes:
            samples[x, z] = y
        for a, b in zip(nodes, nodes[1:]):
            length = math.dist(a[:2], b[:2])
            dx, dz = (b[0]-a[0])/length, (b[1]-a[1])/length
            def point(n, side):
                offset = side * (n[3]/2 + 0.55)
                # Leave a small overlap with the approach after simplification.
                extra = 0 if n[2] else (-0.25 if n is a else 0.25)
                return n[0] - dz*offset + extra*dx, n[1] + dx*offset + extra*dz
            strips.append(Polygon([point(a,-1), point(a,1), point(b,1), point(b,-1)]))
            segments.append((LineString([a[:2], b[:2]]), a[4], b[4]))
            for n in (a, b):
                if not n[2]:
                    ends.append(LineString([point(n,-1), point(n,1)]))
                else:
                    strips.append(Point(n[:2]).buffer(n[3]/2 + 0.55, quad_segs=4))
    # Close narrow slits between overlapping carriageways. Keep larger islands.
    deck = union_all(strips).buffer(1.5).buffer(-1.5).simplify(0.15).segmentize(7)
    deck = orient_polygons(deck, exterior_cw=True)
    openings = union_all(ends).buffer(1.5)
    prepare(deck)
    points = list(samples)
    rails = []
    for poly in getattr(deck, 'geoms', [deck]):
        for ring in (poly.exterior, *poly.interiors):
            pts = list(ring.coords)
            points.extend(pts[:-1])
            for a, b in zip(pts, pts[1:]):
                # Clip rather than discard a whole edge where a ramp meets ground.
                visible = LineString([a, b]).difference(openings)
                for edge in getattr(visible, 'geoms', [visible]):
                    if edge.length > 0.05:
                        rails.append((edge.coords[0], edge.coords[-1]))

    # Preserve interior samples. Fill concave boundary pockets separately.
    triangles = [t for t in delaunay_triangles(MultiPoint(points)).geoms if deck.covers(t)]
    rest = deck.difference(union_all(triangles))
    triangles.extend(constrained_delaunay_triangles(rest).geoms)
    assert abs(sum(t.area for t in triangles) - deck.area) < 0.01
    tree = STRtree([s[0] for s in segments])
    indices, vertices = {}, []

    def vertex(p):
        if p not in indices:
            if p in samples:
                y = samples[p]
            else:
                q = Point(p)
                line, y0, y1 = segments[tree.nearest(q)]
                y = y0 + (y1-y0)*line.project(q, normalized=True)
            indices[p] = len(vertices)
            vertices.append([round(p[0], 3), round(p[1], 3), round(y, 3)])
        return indices[p]

    faces = [vertex(p) for t in triangles for p in list(t.exterior.coords)[:3]]
    boundary = [vertex(p) for edge in rails for p in edge]
    return dict(vertices=vertices, faces=faces, rails=boundary)


def match(groups):
    # Traffic roads are clipped at junctions and often join several OSM ways.
    # Match a run of centreline, never a single intersection point or a name.
    lines, owners = [], []
    for i, group in enumerate(groups):
        for path in group['paths']:
            lines.append(LineString([p[:2] for p in path['nodes']]))
            owners.append(i)
    tree = STRtree(lines)
    roads = {}
    for file in sorted((CITY / 'roads').glob('*.json')):
        roads.update(json.loads(file.read_text())['roads'])
    custom = []
    for key, r in sorted(roads.items(), key=lambda pair: int(pair[0])):
        coords = list(zip(r['line'][::2], r['line'][1::2]))
        road = LineString(coords)
        if r['name'] == 'Pont Jacques-Cartier' and road.bounds[0] < 2751 and road.bounds[2] > 1600:
            custom.append(int(key))
        for j in tree.query(road, predicate='dwithin', distance=0.75):
            # The source projection is shared, so sub-metre tolerance is enough.
            overlap = road.intersection(lines[j].buffer(0.75, cap_style='flat')).length
            if overlap >= min(5, 0.6 * min(road.length, lines[j].length)):
                groups[owners[j]]['roads'].append(int(key))
    for group in groups:
        group['roads'] = sorted(set(group['roads']))
    return custom


if __name__ == '__main__':
    ways = collect(Path(sys.argv[1]))
    groups = profiles(ways)
    heights(groups)
    custom = match(groups)
    print(len(set(w[1] for w in ways)), 'OSM ways,', len(groups), 'connected groups,',
          sum(len(g['paths']) for g in groups), 'profiles,', sum(len(g['roads']) for g in groups), 'traffic road matches')
    out = ROOT / 'src/city/bridges.json'
    out.write_text(json.dumps(dict(custom=custom, groups=groups), ensure_ascii=False, separators=(',', ':')) + '\n')
