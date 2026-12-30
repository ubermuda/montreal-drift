"""Offline site patch. Run from the repository root with a local OSM map.json.
Requires shapely >=2.1, numpy, pyproj and rasterio. No tile writes.
"""
import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from pyproj import Transformer
from shapely import (LineString, Point, Polygon, box, constrained_delaunay_triangles,
                     line_merge, orient_polygons, union_all)

project = Transformer.from_crs(4326, 2950, always_xy=True)
east, north = 299232, 5040149
city = Path('public/city')
elements = json.loads(Path(sys.argv[1]).read_text())['elements']


def point(e):
    x, y = project.transform(e['lon'], e['lat'])
    return round(x-east, 2), round(north-y, 2)


nodes = {e['id']: point(e) for e in elements if e['type'] == 'node'}
ways = {e['id']: LineString([nodes[k] for k in e['nodes']]) for e in elements
        if e['type'] == 'way' and all(k in nodes for k in e['nodes'])}
park = Polygon(ways[4767368])
upper = Polygon(ways[655085874], [ways[433686252]])
lower = Polygon(line_merge(union_all([ways[165257885], ways[1087941426]])))
water = upper.union(lower)
shore = water.buffer(.85).difference(water)
bridges = [433686254, 433686256]
paths, excluded = [], [water, Polygon(ways[433686250])]
for e in elements:
    if e['type'] != 'way' or e['id'] not in ways:
        continue
    line, t = ways[e['id']], e.get('tags', {})
    if not park.intersects(line):
        continue
    if line.is_ring and ('building' in t or t.get('leisure') in ('pitch', 'playground', 'swimming_pool')):
        excluded.append(Polygon(line).buffer(1))
    kind = t.get('highway')
    if kind in ('footway', 'path', 'steps', 'pedestrian', 'cycleway'):
        width = {'path': 1.6, 'steps': 2, 'cycleway': 3.5, 'pedestrian': 5}.get(kind, 3)
        if t.get('area') == 'yes' and line.is_ring:
            paths.append(Polygon(line))
        else:
            paths.append(line.buffer(width/2, quad_segs=3))
walk = union_all(paths).intersection(park).simplify(.12)
excluded = union_all(excluded + [walk.buffer(.55)])
trees = [nodes[e['id']] for e in elements if e['type'] == 'node'
         and e.get('tags', {}).get('natural') == 'tree' and park.contains(Point(nodes[e['id']]))
         and not excluded.intersects(Point(nodes[e['id']]))]

# Heights sampled on a 10 m grid. Taper to the existing terrain at the boundary.
source = '/vsicurl/https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/QC-600023_52_CMM_2023-1m-dtm.tif'
if len(sys.argv) > 2:
    dtm = np.load(sys.argv[2])
else:
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(source) as f, \
            WarpedVRT(f, crs='EPSG:2950', transform=from_origin(east-300, north+3300, 1, 1),
                      width=1000, height=1100) as v:
        dtm = v.read(1)
heights = {}
for z in range(-3240, -2310, 10):
    for x in range(-210, 570, 10):
        p = Point(x, z)
        if not park.contains(p):
            continue
        y = float(np.median(dtm[z+3298:z+3302, x+298:x+302])) - 7
        # Keep each basin level, with a drop at the spillway between them.
        if ways[433686256].distance(p) < 10:
            y = 32.7
        elif min(upper.distance(p), lower.distance(p)) < 8:
            y = 32.1 if upper.distance(p) <= lower.distance(p) else 29.5
        heights[f'{x},{z}'] = [round(100*y), min(100, round(park.boundary.distance(p)*2.5))]


def patch(info):
    cx, cz = info['x'], info['z']
    bounds = box(cx-125, cz-125, cx+125, cz+125)
    if not park.intersects(bounds):
        return
    # Retain road, sidewalk, plaza, bank and building triangles verbatim.
    raw = (city/info['file']).read_bytes()
    _, nv, ni, size = np.frombuffer(raw, '<u4', 4).tolist()
    verts = np.frombuffer(raw, '<i2', nv*4, 32).reshape((-1, 4))
    indices = np.frombuffer(raw, f'<u{size}', ni, 32+nv*8).reshape((-1, 3))
    land = {2: [], 3: [], 6: []}
    for tri in indices:
        kind = int(verts[tri[0], 3]) >> 8
        if kind in land:
            land[kind].append(Polygon(verts[tri][:, [0, 2]]/64 + [cx, cz]))
    base = {k: union_all(parts) for k, parts in land.items()}
    site = union_all(list(base.values())).intersection(park)
    layers = {k: geom.difference(park) for k, geom in base.items()}
    for k, geom in [(6, water), (4, walk), (8, shore), (3, park)]:
        layers[k] = layers.get(k, Polygon()).union(site.intersection(geom))
        site = site.difference(geom)
    points, faces = {}, []
    for k, geom in layers.items():
        for tri in constrained_delaunay_triangles(geom).geoms:
            for x, z in list(orient_polygons(tri, exterior_cw=True).exterior.coords)[:3]:
                key = (round((x-cx)*64), round((z-cz)*64), k)
                faces.append(points.setdefault(key, len(points)))
    local = [[round((x-cx)*10), round((z-cz)*10)] for x, z in trees
             if cx-125 <= x < cx+125 and cz-125 <= z < cz+125 and layers[3].contains(Point(x,z))]
    return dict(vertices=nv, indices=ni, points=list(points), faces=faces, trees=local)


tiles = {i['file']: data for i in json.loads((city/'map.json').read_text())['tiles'] if (data := patch(i))}
lamps = [nodes[e['id']] for e in elements if e['type'] == 'node'
         and e.get('tags', {}).get('highway') == 'street_lamp'
         and ways[433686256].distance(Point(nodes[e['id']])) < 4]
result = dict(lamps=lamps, outline=list(park.exterior.coords), heights=heights, tiles=tiles,
              bridges=[list(ways[k].coords) for k in bridges])
Path('src/city/la-fontaine.json').write_text(json.dumps(result, separators=(',', ':'))+'\n')
print(len(tiles), 'tiles,', sum(len(t['trees']) for t in tiles.values()), 'trees')
