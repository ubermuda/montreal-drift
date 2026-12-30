"""Extract a road finish supplement only. See docs/road-surfaces.md."""
import json
import math
import sys
from collections import Counter
from pathlib import Path

import osmium
import pyproj
from shapely.geometry import LineString

area = json.load(open('tools/map/areas/central.json'))
city = json.load(open('public/city/map.json'))
size = city['tileSize']
tiles = {(t['x'], t['z']) for t in city['tiles']}
project = pyproj.Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
ox, oy = map(round, project(*area['centre'][::-1]))
# Same road classes and deliberate path exception as tools/map/import_osm.py.
lanes = dict(motorway=4, trunk=4, primary=3, secondary=3, tertiary=2, residential=2,
             unclassified=2, living_street=1, service=1, raceway=2)
counts = Counter()
ways = []
with osmium.io.Reader(sys.argv[1]) as reader:
    date = reader.header().get('osmosis_replication_timestamp')
data = osmium.FileProcessor(sys.argv[1]).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
for w in data.with_filter(osmium.filter.KeyFilter('highway')):
    tags = w.tags
    name = tags.get('name', '')
    path = name in area['paths']
    kind = 'service' if path else tags['highway'].removesuffix('_link')
    if kind not in lanes or len(w.nodes) < 2 or tags.get('area') == 'yes':
        continue
    if tags.get('tunnel', 'no') != 'no' or tags.get('bridge', 'no') != 'no' or tags.get('layer', '').startswith('-'):
        continue
    if tags.get('indoor') == 'yes' or tags.get('covered') == 'yes':
        continue
    if kind == 'service' and tags.get('service') in ('parking_aisle', 'drive-through'):
        continue
    points = [(round(x-ox, 1), round(oy-y, 1)) for x, y in (project(n.lon, n.lat) for n in w.nodes)]
    line = LineString(points)
    if not line.length:
        continue
    m = line.interpolate(.5, normalized=True)
    if tuple(size * math.floor(a / size) + size / 2 for a in (m.x, m.y)) not in tiles:
        continue
    surface = tags.get('surface', 'missing')
    counts[surface] += 1
    if not path and surface in ('missing', 'asphalt'):
        continue  # original pavement is the fallback
    if surface not in ('asphalt','paved','compacted','dirt','ground','fine_gravel','gravel','unpaved','paving_stones',
                       'sett','cobblestone','pebblestone','concrete','concrete:lanes','concrete:plates'):
        continue
    n = tags.get('lanes', '')
    lane_count = int(n) if n.isdecimal() else lanes[kind]
    parking = 0 if kind in ('motorway','trunk') else 2.2 if tags.get('oneway') == 'yes' and lane_count > 2 else 4.4
    width = 6 if path else 4.5 if kind == 'service' else 10.5 if kind == 'raceway' else max(8, lane_count * 3.3 + parking)
    ways.append([w.id, name, surface, round(width, 1), round(m.x, 1), round(m.y, 1), tags.get('motor_vehicle', '') if path else '',
                 [v for p in points for v in p]])
out = dict(date=date, counts=dict(sorted(counts.items())), ways=sorted(ways))
Path('src/city/road-surfaces.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':'))+'\n')
print(len(ways), counts)
