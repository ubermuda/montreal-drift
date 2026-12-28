"""OpenStreetMap -> plain city description, in metres east/north of the area's centre.

Usage: import_osm.py AREA.json RAW.json OUT.json   (downloads RAW.json if it is missing)

Everything that knows about a data source lives in importers like this one.
make_tiles.py and the game only see the plain description, so another city or
another source needs a new area file or a new importer, nothing else.
"""
import json, os, sys, urllib.parse, urllib.request
from pyproj import Transformer
from shapely import STRtree, prepare
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

STREETS = {'motorway': 4, 'trunk': 4, 'primary': 3, 'secondary': 3, 'tertiary': 2, 'residential': 2,
           'unclassified': 2, 'living_street': 1, 'service': 1, 'raceway': 2}
LANE, LEVEL = 3.3, 3.4

def bounds(area):
    """West, south, east, north edge in metres from the centre point."""
    (x, y), (nx, ny) = area['from'], area['tiles']
    return x, y, x + nx * area['tile'], y + ny * area['tile']

def cover(area):
    """The ground that gets tiles: the whole rectangle, or only the tiles listed (column, row, counted from the origin)."""
    if 'only' not in area: return box(*bounds(area))
    t = area['tile']; return unary_union([box(c * t, r * t, c * t + t, r * t + t) for c, r in area['only']])

def download(area, path):
    x0, y0, x1, y1 = bounds(area)
    back = Transformer.from_crs(area['epsg'], 4326, always_xy=True).transform; ox, oy = origin(area)
    (w, s), (e, n) = back(ox + x0 - 60, oy + y0 - 60), back(ox + x1 + 60, oy + y1 + 60)
    query = f"""[out:json][timeout:180][maxsize:900000000][bbox:{s},{w},{n},{e}];(
      way[building];relation[building];way["building:part"];relation["building:part"];
      way[highway];way[leisure];relation[leisure];way[landuse];relation[landuse];way[place=square];node[natural=tree];
      way[natural~"^(water|wood)$"];relation[natural~"^(water|wood)$"];
      node[highway=traffic_signals];node[railway=subway_entrance];
      node[name][~"^(amenity|shop|tourism)$"~"."];);out body geom;"""
    ask(query, path)

def ask(query, path):
    request = urllib.request.Request('https://overpass-api.de/api/interpreter',
        urllib.parse.urlencode({'data': query}).encode(), {'User-Agent': 'map-build-script'})
    with urllib.request.urlopen(request, timeout=240) as r, open(path, 'wb') as f:
        f.write(r.read())

def origin(area):
    return [round(v) for v in Transformer.from_crs(4326, area['epsg'], always_xy=True).transform(*area['centre'][::-1])]

def number(text):
    try: return float(str(text).split(';')[0].replace('m', '').replace(',', '.').strip())
    except ValueError: return None

def polygons(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polygons(q)]

def main(area_file, raw_file, out_file):
    area = json.load(open(area_file))
    if not os.path.exists(raw_file): download(area, raw_file)
    elements = json.load(open(raw_file))['elements']
    project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    ox, oy = origin(area)
    def xy(p):
        x, y = project(p['lon'], p['lat'])
        return (x - ox, y - oy)
    # What stands just outside the area is kept too, marked `near`: it blocks trees and narrows streets, but another area draws it.
    frame = cover(area); near = frame.buffer(60); prepare(frame); prepare(near)

    def shape(e):
        """The element as polygons, holes included."""
        if e['type'] == 'way':
            pts = [xy(p) for p in e.get('geometry', [])]
            return polygons(Polygon(pts).buffer(0)) if len(pts) > 3 and pts[0] == pts[-1] else []
        rings = {'outer': [], 'inner': []}
        for m in e.get('members', []):
            if m.get('geometry') and m['role'] in rings: rings[m['role']].append(LineString([xy(p) for p in m['geometry']]))
        solid = {k: unary_union(list(polygonize(unary_union(v)))) if v else Polygon() for k, v in rings.items()}
        return polygons(solid['outer'].difference(solid['inner']))

    # --- Buildings
    def use(t):
        b = t.get('building', t.get('building:part', 'yes'))
        if b in ('church', 'cathedral', 'chapel', 'university', 'college', 'school', 'museum', 'government', 'civic', 'train_station') \
                or t.get('amenity') in ('place_of_worship', 'university', 'college'): return 'stone'
        if b in ('apartments', 'residential', 'house', 'terrace', 'detached', 'semidetached_house'): return 'home'
        if b in ('office', 'commercial', 'hotel') or 'office' in t or t.get('tourism') == 'hotel': return 'office'
        return 'other'
    def heights(t, footprint, seed, parent=None):
        top = number(t.get('height'))
        if top is None and number(t.get('building:levels')) is not None: top = number(t['building:levels']) * LEVEL + 1
        guessed = top is None
        if guessed and parent: top = parent
        elif guessed:  # no data: a steady guess from the size of the footprint
            low, high = (7, 11) if footprint < 150 else (10, 17) if footprint < 800 else (13, 24)
            top = low + (seed * 2654435761 % 997) / 997 * (high - low)
        base = number(t.get('min_height'))
        if base is None: base = (number(t.get('building:min_level')) or 0) * LEVEL
        return base, top, guessed
    outlines, parts = [], []
    for e in elements:
        t = e.get('tags', {})
        if t.get('location') == 'underground' or (number(t.get('layer', 0)) or 0) < 0: continue
        part = t.get('building:part', 'no') != 'no'
        if part or t.get('building', 'no') not in ('no', 'roof'):
            for g in shape(e):
                if g.area > 8: (parts if part else outlines).append((e['id'], t, g))
    tree = STRtree([g for *_, g in parts])
    buildings, taken, guesses = [], set(), 0
    def add(seed, t, g, base, top, guess):
        g = g.simplify(0.25)
        if top - base < 1.5 or not near.intersects(g): return
        other = {} if frame.contains(g.representative_point()) else {'near': True}
        for p in polygons(g):
            buildings.append({'id': seed, 'seed': seed % 251, 'use': use(t), 'guess': guess, 'base': round(base, 2), 'top': round(min(top, 400), 2), 'name': t.get('name'), **other,
                'rings': [[[round(x, 3), round(y, 3)] for x, y in r.coords[:-1]] for r in (p.exterior, *p.interiors)]})
    for seed, t, g in outlines:
        inside = [i for i in tree.query(g) if i not in taken and parts[i][2].intersection(g).area > 0.6 * parts[i][2].area]
        _, whole, guessed = heights(t, g.area, seed)
        if not inside:
            guesses += guessed; add(seed, t, g, *heights(t, g.area, seed)); continue
        # Mapped in parts: draw the parts, and only fill what they leave uncovered.
        tops = []
        for i in inside:
            taken.add(i); pid, pt, pg = parts[i]
            base, top, guess = heights(pt, pg.area, pid, whole); tops.append(top)
            add(seed, {**t, **pt}, pg, base, top, guess and guessed)
        ground = [parts[i][2] for i in inside if heights(parts[i][1], 1, 1, whole)[0] < 4]
        rest = g.difference(unary_union(ground).buffer(0.3)).buffer(-0.5).buffer(0.5)
        for p in polygons(rest):
            if p.area > 30: add(seed, t, p, 0, min(tops), True)
    for i, (pid, pt, pg) in enumerate(parts):
        if i not in taken: add(pid, pt, pg, *heights(pt, pg.area, pid))

    # --- Streets: only what a car could drive on, at ground level
    streets, ends = [], {}
    for e in elements:
        t = e.get('tags', {}); kind = t.get('highway')
        if e['type'] != 'way' or kind is None: continue
        kind = kind.removesuffix('_link')
        if t.get('name') in area.get('paths', []): kind = 'service'; t = {**t, 'width': 6}  # a footpath worth driving
        if t.get('name') in area.get('tracks', []) and kind != 'cycleway': kind = 'raceway'  # a race track that is also mapped as a road
        if kind not in STREETS or 'geometry' not in e: continue
        if t.get('tunnel', 'no') != 'no' or t.get('indoor') == 'yes' or t.get('covered') == 'yes' or (number(t.get('layer', 0)) or 0) < 0: continue
        if kind == 'service' and t.get('service') in ('parking_aisle', 'drive-through'): continue
        line = LineString([xy(p) for p in e['geometry']])
        if not line.intersects(frame.buffer(40)): continue
        lanes = number(t.get('lanes')) or STREETS[kind]
        parking = 0 if kind in ('service', 'motorway', 'trunk') else 2.2 if t.get('oneway') == 'yes' and lanes > 2 else 4.4
        width = t['width'] if t.get('width') == 6 else 4.5 if kind == 'service' else 10.5 if kind == 'raceway' else max(8, lanes * LANE + parking)
        streets.append({'name': t.get('name'), 'kind': kind, 'width': round(width, 1), 'oneway': t.get('oneway') == 'yes', 'bridge': t.get('bridge', 'no') != 'no', 'id': e['id'],
                        'line': [[round(x, 2), round(y, 2)] for x, y in line.coords]})
        if kind != 'service':
            for i, n in enumerate(e['nodes']):
                p = xy(e['geometry'][i]); ends.setdefault(n, [p, 0])[1] += 1 if i in (0, len(e['nodes']) - 1) else 2
    out = {'area': area, 'origin': [ox, oy], 'attribution': '© OpenStreetMap contributors (ODbL)', 'buildings': buildings, 'streets': streets,
           'junctions': [p for p, n in ends.values() if n > 2], 'green': [], 'wood': [], 'water': [], 'plaza': [], 'construction': [],
           'trees': [], 'signals': [], 'metro': [], 'places': []}
    ring = lambda p: [[[round(x, 2), round(y, 2)] for x, y in r.coords[:-1]] for r in (p.exterior, *p.interiors)]
    def sort(t, p):
        if t.get('leisure') in ('park', 'garden', 'playground', 'pitch') or t.get('landuse') in ('grass', 'recreation_ground', 'flowerbed'): out['green'].append(ring(p))
        elif t.get('highway') == 'pedestrian' or t.get('place') == 'square': out['plaza'].append(ring(p))
        elif t.get('landuse') == 'construction': out['construction'].append(ring(p))
    for e in elements:
        t = e.get('tags', {})
        if e['type'] == 'node':
            p = xy(e)
            if not near.contains(Point(p)): continue
            if t.get('natural') == 'tree': out['trees'].append([*p, int(t.get('leaf_type') == 'needleleaved')])
            elif t.get('highway') == 'traffic_signals': out['signals'].append(p)
            elif t.get('railway') == 'subway_entrance': out['metro'].append([*p, t.get('name')])
            elif 'name' in t: out['places'].append([t['name'], t.get('amenity') or t.get('shop') or t.get('tourism'), *p])
        elif 'building' not in t and 'building:part' not in t:
            if not any(k in t for k in ('leisure', 'landuse', 'natural', 'highway', 'place')): continue
            for p in shape(e):
                p = p.intersection(near)
                if p.is_empty or p.area < 1: continue
                if t.get('natural') in ('water', 'wood') or t.get('landuse') == 'forest':
                    for q in polygons(p): out['water' if t.get('natural') == 'water' else 'wood'].append(ring(q))
                    continue
                for p in polygons(p): sort(t, p)
    json.dump(out, open(out_file, 'w'), ensure_ascii=False)
    print(f"{len(buildings)} building volumes ({guesses} with a guessed height), {len(streets)} street pieces, {len(out['trees'])} trees, "
          f"{len(out['signals'])} signals, {len(out['metro'])} metro entrances, {len(out['places'])} named places")

if __name__ == '__main__': main(*sys.argv[1:4])
