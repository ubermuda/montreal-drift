"""Build just the Saint-Denis overlay, never map tiles. See docs/pilot-furniture.md."""
from collections import Counter, defaultdict
import json
from pathlib import Path
import subprocess
import sys

from species import enrich
from pyproj import Transformer
from shapely import LineString, MultiLineString, Point, Polygon, STRtree, line_merge, prepare

HERE = Path(__file__).parent
CITY = Path('src/city')
START, END = 9017465725, 8934330757  # Sherbrooke Est, Jean-Talon Est


def read(file):
    return json.loads(file.read_text())


def projection():
    area = read(Path('tools/map/areas/central.json'))
    project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    ox, oy = map(round, project(*area['centre'][::-1]))

    def xy(lat, lon):
        x, y = project(float(lon), float(lat))
        return round(x-ox, 2), round(oy-y, 2)
    return xy


def corridor(roads):
    # The divided section by the railway has two parallel carriageways.
    # Buffer both, terminating on the actual intersection nodes.
    ways = [e for e in roads if e['tags'].get('name') == 'Rue Saint-Denis'
            and e['tags'].get('highway') == 'secondary']
    nodes = {n: p for w in ways for n, p in zip(w['nodes'], w['line'])}
    lo, hi = nodes[END][0], nodes[START][0]
    lines = [(a, b) for way in ways for a, b in zip(way['line'], way['line'][1:])
             if lo <= a[0] <= hi and lo <= b[0] <= hi]
    route = line_merge(MultiLineString(lines))
    area = route.buffer(150, cap_style='flat')
    prepare(area)
    return area


def near(items, metres):
    index = STRtree(items)
    return lambda p: len(index.query(p, 'dwithin', metres)) > 0


def bixi():
    for name in ('bixi.json', 'bixi-regular.json'):
        for station in read(CITY/name)['stations']:
            if station.get('dock'):
                from math import cos, sin
                x, z, turn, n = station['dock']
                d = 0.45 + 0.37*n
                yield LineString([(x+i*cos(turn), z-i*sin(turn)) for i in (-d, d)])
            else:
                yield Point(station['x'], station['z'])


def masks(elements, supports, tiles, xy):
    # Physical clearance tests in map metres, shared across tile boundaries.
    lines = defaultdict(list)
    junctions = Counter()
    nodes = {}
    for e in elements:
        tags = e['tags']
        road = tags.get('highway')
        if e['type'] == 'node':
            pt = Point(xy(e['lat'], e['lon']))
            if road == 'crossing':
                lines['crossing'].append(pt)
            elif tags.get('entrance') or tags.get('barrier') == 'gate':
                lines['access'].append(pt)
            continue
        line = LineString(e['line'])
        if road == 'cycleway' or tags.get('bicycle') == 'designated':
            lines['cycle'].append(line)
        if road == 'service' or tags.get('service') == 'driveway':
            lines['access'].append(line)
        if road in ('steps', 'pedestrian', 'footway', 'path'):
            lines['walk'].append(line)
        if road in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'):
            for i, n in enumerate(e['nodes']):
                junctions[n] += 1 if i in (0, len(e['nodes'])-1) else 2
                nodes[n] = e['line'][i]
    lines['junction'] = [Point(nodes[n]) for n, degree in junctions.items() if degree >= 3]
    for t in tiles:
        lines['building'].extend(Polygon(r) for r in t['rings'] if len(r) >= 3)
        for _, _, width, coords in t['streets']:
            if len(coords) >= 4:
                lines['road'].append(LineString(zip(coords[::2], coords[1::2])).buffer(width/2))
        for obj in t['props']:
            k = obj['type']
            if k in (3, 4, 6, 7, 8):
                lines['car' if k == 8 else 'prop'].append(Point(t['x']+obj['x'], t['z']+obj['z']))
    for group in read(CITY/'bridges.json')['groups']:
        for path in group['paths']:
            pts = path['nodes']
            if len(pts) >= 2:
                lines['deck'].append(LineString([n[:2] for n in pts]).buffer(max(n[3] for n in pts)+1))
    lines['sign'] = [Point(xy(r['LATITUDE'], r['LONGITUDE'])) for r in supports]
    lines['bixi'] = list(bixi())
    distances = dict(deck=0, bixi=3.5, cycle=1.85, junction=9, crossing=2.5, access=2.1,
                     sign=1.25, prop=1.4, car=3, building=1.5, walk=0.85, road=0.45)
    return {name: near(lines[name], d) for name, d in distances.items()}


def records(folder, xy, roads):
    for r in read(folder/'water.json')['elements']:
        kind = r['tags'].get('fire_hydrant:type', 'unknown')
        yield dict(id='hydrant:'+str(r['id']), pos=xy(r['lat'], r['lon']), type=5, scale=1,
                   label=kind, reason='' if kind in ('pillar', 'unknown') else 'unsupported hydrant type')
    for r in roads:
        tags = r['tags']
        if tags.get('power') == 'pole' or tags.get('man_made') == 'utility_pole':
            yield dict(id='pole:'+str(r['id']), pos=xy(r['lat'], r['lon']), label='utility pole',
                       reason='utility geometry unverified')
    for r in read(folder/'trees.json'):
        species = r['Essence_latin'] or ''
        conifer = species.split(' ')[0] in ('Picea', 'Pinus', 'Abies', 'Thuja', 'Tsuga', 'Juniperus')
        diameter = float(r['DHP'] or 0)
        scale = round(min(1.18, 0.72 + diameter/100), 2) if diameter > 0 else 0.9
        yield dict(id='tree:'+':'.join(r[k] for k in ('ARROND','INV_TYPE','EMP_NO')),
                   pos=xy(r['Latitude'], r['Longitude']), type=0 if conifer else 1, scale=scale,
                   label=r['Essence_fr'] or species, street=r['Rue'] or '',
                   surveyed=(r['Date_Releve'] or '')[:10], reason='' if species else 'species unknown')


def tile_data(infos, tile_root):
    response = subprocess.check_output(['node', HERE/'tiles.mjs', tile_root], input=json.dumps(infos).encode())
    return [json.loads(line) for line in response.splitlines()]


def build(folder, tile_root):
    xy = projection()
    osm = read(folder/'roads.json')
    roads = osm['elements']
    for e in roads:
        if e['type'] == 'way':
            e['line'] = [xy(n['lat'], n['lon']) for n in e['geometry']]
    area = corridor(roads)
    manifest = read(Path('public/city/map.json'))
    size = manifest['tileSize']
    assert size == 250
    infos = [t for t in manifest['tiles'] if area.distance(Point(t['x'], t['z'])) < 205]
    tiles = tile_data(infos, tile_root)
    checks = masks(roads, read(folder/'supports.json'), tiles, xy)
    candidates = [r for r in records(folder, xy, roads) if area.contains(Point(r['pos']))]
    assert len(candidates) == len(set(r['id'] for r in candidates))
    trees = near([Point(r['pos']) for r in candidates if r['id'].startswith('tree:')], 4)
    patches = defaultdict(lambda: dict(remove=[], add=[]))
    keep = []
    for t in tiles:
        for obj in t['props']:
            if obj['type'] not in (0,1,2,5):
                continue
            p = Point(t['x']+obj['x'], t['z']+obj['z'])
            if area.contains(p) and (obj['type'] == 5 or trees(p)):
                patches[t['file']]['remove'].append([obj['type'], obj['x']*64, obj['z']*64])
            else:
                keep.append(p)
    checks['existing'] = near(keep, 3.5)
    occupied = []
    files = {t['file'] for t in tiles}
    for r in sorted(candidates, key=lambda r: r['id']):
        x, z = r['pos']
        p = Point(x,z)
        r['area'] = min(manifest['labels'], key=lambda a:(x-a[1])**2+(z-a[2])**2)[0]
        r['reason'] = r['reason'] or next((k for k, test in checks.items() if test(p)), '')
        if r['reason']:
            continue
        if any((x-u)**2+(z-v)**2 < 3.5**2 for u,v in occupied):
            r['reason'] = 'close pair'
            continue
        occupied.append((x,z))
        file = f'{int(x//size)}_{int(-z//size)}.tile'
        assert file in files
        patches[file]['add'].append([r['type'], x, z, r['scale']])
    for kind in ('hydrant', 'tree', 'pole'):
        print(kind, Counter(r['reason'] or 'placed' for r in candidates if r['id'].startswith(kind)))
    print(len(candidates), 'records;', len(occupied), 'placed;', len(patches), 'tiles;',
          Counter(i[0] for t in patches.values() for i in t['remove']), 'replaced')
    enrich(candidates, patches, read(folder/'trees.json'), tiles, xy)
    stamps = dict(**read(folder/'dates.json'), roads=osm['osm3s']['timestamp_osm_base'],
                  hydrants=read(folder/'water.json')['osm3s']['timestamp_osm_base'])
    for suffix, data in [('tiles', patches), ('records', dict(dates=stamps, rows=candidates))]:
        (CITY/('pilot-furniture-'+suffix+'.json')).write_text(
            json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))+'\n')


if __name__ == '__main__':
    build(*map(Path, sys.argv[1:]))
