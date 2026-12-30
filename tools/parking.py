"""python3 tools/parking.py /path/to/gtfs_stm.zip  (requires pyproj).

Read the STM schedule and existing road graph. Only the curb clearance
points are saved, in map metres, independent of traffic streaming order.
"""
import csv
import io
import json
import sys
from pathlib import Path
from zipfile import ZipFile

from pyproj import Transformer

root = Path(__file__).resolve().parents[1]
city = root / 'public/city'
area = json.loads((root / 'tools/map/areas/central.json').read_text())
project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
ox, oy = map(round, project(*area['centre'][::-1]))


def rows(feed, name):
    with feed.open(name + '.txt') as data:
        yield from csv.DictReader(io.TextIOWrapper(data, encoding='utf-8-sig', newline=''))


with ZipFile(sys.argv[1]) as feed:
    routes = {r['route_id'] for r in rows(feed, 'routes') if r['route_type'] == '3'}
    trips = {t['trip_id'] for t in rows(feed, 'trips') if t['route_id'] in routes}
    stops = {t['stop_id'] for t in rows(feed, 'stop_times') if t['trip_id'] in trips}
    points = set()
    for stop in rows(feed, 'stops'):
        if stop['stop_id'] in stops:
            x, y = project(float(stop['stop_lon']), float(stop['stop_lat']))
            points.add((round(x - ox, 1), round(oy - y, 1)))
    version = next(rows(feed, 'feed_info'))['feed_version']

junctions = set()
for key in json.loads((city / 'map.json').read_text())['roads']:
    roads = json.loads((city / 'roads' / (key + '.json')).read_text())
    junctions.update((x, z) for x, z, *_ in roads['junctions'].values())

print(version, len(points), 'bus stops,', len(junctions), 'junctions')
data = dict(feed=version, stops=sorted(points), junctions=sorted(junctions))
(root / 'src/city/parking.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
