"""Run from the repo root. See docs/bixi.md for the dated input files."""
import json
import math
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np
import shapely as geo
from pyproj import Transformer

cache = Path(sys.argv[1])
read = lambda path: json.loads(Path(path).read_text())
area = read('tools/map/areas/central.json')
city = read('public/city/map.json')
parking = read('src/city/parking.json')
project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
ox, oy = map(round, project(*area['centre'][::-1]))
grid = np.fromfile('src/city/montreal.bin', dtype='<u2').reshape(-1, 811)


def ground(x, z):
    # Same triangle split as elevation.js.
    u, v = (x+32500)/50, (z+23000)/50
    i, j = int(u), int(v)
    a, b = u-i, v-j
    return (grid[j, i]*(1-max(a,b)) + grid[j+1, i+1]*min(a,b)
            + grid[j+int(b>=a), i+int(a>b)]*abs(a-b))/4


info, status = [read(cache/f'station_{key}.json') for key in ('information', 'status')]
stamp = datetime.fromtimestamp(status['last_updated'], timezone.utc)
local = stamp.astimezone(ZoneInfo('America/Montreal'))
if not '2026-11-16' <= local.date().isoformat() <= '2027-04-14':
    raise ValueError('Use a winter observation. Review the operator dates before changing season.')
if abs(info['last_updated']-status['last_updated']) > 600:
    raise ValueError('Download both GBFS feeds together')
states = {s['station_id']: s for s in status['data']['stations']}
rows, tiles = [], {}
for s in info['data']['stations']:
    key = s['station_id']
    state = states[key]
    x, y = project(s['lon'], s['lat'])
    x, z = round(x-ox, 2), round(oy-y, 2)
    tile = next((t for t in city['tiles'] if -125 <= x-t['x'] < 125 and -125 <= z-t['z'] < 125), None)
    if not tile:
        raise ValueError(f'Station {key} outside the mapped area')
    tiles[tile['file']] = tile
    active = all(state[k] for k in ('is_installed', 'is_renting', 'is_returning'))
    label = min(city['labels'], key=lambda p: math.hypot(x-p[1], z-p[2]))[0]
    rows.append(dict(id=key, external_id=s['external_id'], code=s['short_name'], name=s['name'], lat=s['lat'], lon=s['lon'],
                     x=x, z=z, area=label, capacity=s['capacity'], bikes=state['num_bikes_available'],
                     active=active, docks=state['num_docks_available'], renting=bool(state['is_renting']),
                     returning=bool(state['is_returning']), reported=state['last_reported'], file=tile['file']))
if not rows or len({r['id'] for r in rows}) != len(rows) or len(rows) != len(status['data']['stations']):
    raise ValueError('Inconsistent station IDs')

# Build all site estimates offline. Missing outer tiles abort the update.
result = subprocess.run(['node', 'tools/bixi-surfaces.mjs', str(cache)], check=True,
                        input=json.dumps(list(tiles.values())), capture_output=True, text=True)
lines = iter(result.stdout.splitlines())
custom = json.loads(next(lines))
keepout = [geo.Point(p).buffer(5) for p in custom['entrances']]
for stair in custom['stairs']:
    keepout.append(geo.LineString([stair['bottom'], stair['top']]).buffer(stair['width']/2+stair['apron']+5))
for kind, distance in [('stops', 5), ('junctions', 5)]:
    keepout.extend(geo.buffer(geo.points(parking[kind]), distance))
guard = geo.STRtree(keepout)


def fit(row, data, previous):
    x, z = row['x'], row['z']
    point = geo.Point(x, z)
    near = point.buffer(17)
    obstacles = [keepout[i] for i in guard.query(near)] + previous
    access = []
    for ring in custom['pavilions']:
        if len(ring) >= 3:
            obstacles.append(geo.Polygon(ring).buffer(0.8))
    for kind, triangle in data['surfaces']:
        polygon = geo.Polygon(triangle)
        if polygon.area == 0 or not near.intersects(polygon):
            continue
        if kind in (0, 5, 6, 7):  # road, snowbank, ice or kerb
            obstacles.append(polygon.buffer(0.52) if kind == 5 else polygon)
        elif kind in (1, 3, 4):
            access.append(polygon)
    for ring in data['buildings']:
        if len(ring) >= 3:
            obstacles.append(geo.Polygon(ring).buffer(0.6))
    for k, px, pz, scale in data['props']:
        if math.hypot(px-x, pz-z) < 20:
            obstacles.append(geo.Point(px,pz).buffer((2.5 if k == 8 else 1.15 if k <= 2 else 0.6)*scale))
    tile = tiles[row['file']]
    bounds = geo.box(tile['x']-124, tile['z']-124, tile['x']+124, tile['z']+124)
    free = bounds.intersection(near).difference(geo.union_all(obstacles))
    walk = geo.union_all(access)
    geo.prepare(free)
    geo.prepare(walk)
    # Prefer a long row parallel to the nearest street. Try compact racks
    # when the terminal and a 1.5 m clear approach would otherwise not fit.
    segments = []
    for _, _, _, line in data['streets']:
        pts = list(zip(line[::2], line[1::2]))
        for a,b in zip(pts, pts[1:]):
            segments.append((geo.LineString([a,b]).distance(point), math.atan2(b[1]-a[1], b[0]-a[0])))
    angle = min(segments, default=(0,0))[1]
    best, chosen = 13, None
    offsets = sorted((math.hypot(a,b), a,b) for a in np.arange(-12,12.1,0.5) for b in np.arange(-12,12.1,0.5))
    for turn in (angle, angle+math.pi/2, angle+math.pi/4, angle-math.pi/4):
        u, v = math.cos(turn), math.sin(turn)
        for distance, a,b in offsets:
            if distance > min(best, 12):
                break
            px, pz = round(x+a*u-b*v, 2), round(z+a*v+b*u, 2)
            def pad(l, low, high):
                return geo.Polygon([(px+i*u-j*v, pz+i*v+j*u) for i,j in
                                    [(-l,low),(l,low),(l,high),(-l,high)]])
            for n in (8, 5, 3):
                score = distance + (8-n)*0.55 + (turn != angle)
                if score >= best or n > row['capacity']:
                    continue
                half = 0.45 + n*0.37
                footprint = pad(half+0.15, -1, 1)
                if not free.covers(footprint):
                    continue
                h = [ground(i,j) for i,j in list(footprint.exterior.coords)[:4]]
                if abs(h[0]-h[3]) > 0.15 or abs(h[1]-h[2]) > 0.15 or abs(h[0]-h[1]) > half*0.16:
                    continue
                for side in (1,-1):
                    aisle = pad(half, side, side*2.5)
                    if free.covers(aisle) and walk.intersection(aisle).area > 1.5:
                        best = score
                        chosen = [px, pz, round(-turn + (math.pi if side < 0 else 0), 6), n]
                        break
    return chosen


for line in lines:
    data = json.loads(line)
    previous = []
    for row in rows:
        if row['file'] != data['file'] or not row['active']:
            continue
        row['dock'] = fit(row, data, previous)
        if row['dock']:
            previous.append(geo.Point(*row['dock'][:2]).buffer(5))
out = dict(observed=stamp.isoformat(), season=['2026-11-16','2027-04-14'],
           source='https://gbfs.velobixi.com/gbfs/2-2/fr/', stations=sorted(rows, key=lambda r:r['id']))
print(len(rows), 'stations,', sum(bool(r.get('dock')) for r in rows), 'placed')
Path('src/city/bixi.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',',':'))+'\n')
