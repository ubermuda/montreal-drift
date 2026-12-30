"""Build only the sports overlay. Source snapshot and requirements in docs/sports.md."""
import json
import math
import sys
from collections import Counter
from pathlib import Path

import osmium
import pyproj
from shapely.geometry import Polygon, LineString
from shapely.strtree import STRtree

area = json.load(open('tools/map/areas/central.json'))
city = json.load(open('public/city/map.json'))
tiles = {(t['x'], t['z']) for t in city['tiles']}
project = pyproj.Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
ox, oy = map(round, project(*area['centre'][::-1]))
sports = {'soccer', 'tennis', 'basketball', 'baseball', 'boules', 'beachvolleyball',
          'volleyball', 'pickleball', 'american_football', 'canadian_football', 'rugby', 'softball'}
# Only surveyed sports enclosures in Parc La Fontaine. Never close a gap between ways.
fences = {1299295646, 1299295647, 1299295651, 1299562258, *range(1299441799, 1299441805)}
pitches, barriers = {}, {}
ways = osmium.FileProcessor(sys.argv[1]).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
for w in ways.with_filter(osmium.filter.KeyFilter('leisure', 'barrier')):
    tags = w.tags
    if w.id not in fences and w.id != 4767368:
        if tags.get('leisure') != 'pitch' or tags.get('sport') not in sports or not w.is_closed():
            continue
        if tags.get('indoor') == 'yes' or tags.get('location') in ('roof', 'indoor') or 'building' in tags:
            continue
    points = [(x - ox, oy - y) for x, y in (project(n.lon, n.lat) for n in w.nodes)]
    if w.id == 4767368:
        park = Polygon(points)
    elif w.id in fences:
        if tags.get('barrier') == 'fence':
            barriers[w.id] = LineString(points)
    else:
        poly = Polygon(points)
        if poly.is_valid and 25 < poly.area < 18000 and poly.length < 650:
            pitches[w.id] = (poly, tags['sport'], tags.get('name', ''))

# Drop overlapping layouts rather than draw conflicting games or equip a whole complex.
ids = list(pitches)
index = STRtree([pitches[i][0] for i in ids])
rows = {}
for key, (shape, kind, name) in list(pitches.items()) + [(i, (s, 'fence', '')) for i, s in barriers.items()]:
    x, z = shape.centroid.coords[0]
    tile = tuple(250 * math.floor(v / 250) + 125 for v in (x, z))
    if tile not in tiles:
        continue
    row = dict(id=key, sport=kind, x=round(x, 2), z=round(z, 2))
    if name:
        row['name'] = name
    if park.contains(shape.centroid):
        row['park'] = True
    if kind == 'fence':
        ring = shape.coords
    else:
        if any(ids[j] != key and shape.intersection(pitches[ids[j]][0]).area > .03 * shape.area
               and (pitches[ids[j]][0].area, ids[j]) < (shape.area, key) for j in index.query(shape)):
            continue
        ring = list(shape.exterior.coords)[:-1]
        rect = shape.minimum_rotated_rectangle
        a, b, c = list(rect.exterior.coords)[:3]
        if math.dist(a, b) < math.dist(b, c):
            a, b = b, c
        length = math.dist(a, b)
        width = rect.area / length
        if shape.area / rect.area > .965 and 1.25 < length / width < 2.6:
            row['frame'] = [round(length, 2), round(width, 2), round(math.atan2(b[1]-a[1], b[0]-a[0]), 6)]
    row['points'] = [round(v, 2) for pt in ring for v in pt[:2]]
    rows.setdefault('%d,%d' % tile, []).append(row)

Path('src/city/sports.json').write_text(json.dumps(rows, separators=(',', ':'), ensure_ascii=False) + '\n')
for only_park in [False, True]:
    print(Counter(r['sport'] for group in rows.values() for r in group if not only_park or r.get('park')))
