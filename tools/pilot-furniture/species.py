"""Join original city tree records by inventory key, preserving all pilot placements."""
from pathlib import Path
import json
import math
import sys

from shapely import Point, Polygon, STRtree


def enrich(rows, patches, records, tiles, xy):
    by_id = {}
    for r in records:
        key = 'tree:'+':'.join(r[k] for k in ('ARROND','INV_TYPE','EMP_NO'))
        if key in by_id:
            raise ValueError('Ambiguous tree '+key)
        by_id[key] = r
    walls = STRtree([Polygon(ring) for tile in tiles for ring in tile['rings'] if len(ring)>=3])
    placed = {}
    for row in rows:
        if not row['id'].startswith('tree:'):
            continue
        source = by_id[row['id']]
        pos = xy(source['Latitude'], source['Longitude'])
        if tuple(row['pos']) != pos or row['surveyed'] != (source['Date_Releve'] or '')[:10]:
            raise ValueError('Tree moved or resurveyed, refresh the inventory first: '+row['id'])
        row['latin'] = source['Essence_latin'] or ''
        row['dhpCm'] = float(source['DHP']) if source['DHP'] else None
        if row['reason']:
            continue
        point = Point(pos)
        # Horizontal envelope to the nearest building, with room for rounding.
        distance = point.distance(walls.geometries[walls.nearest(point)])
        row['crownLimit'] = math.floor((distance-0.25)*100)/100
        placed[pos] = row
    for patch in patches.values():
        for entry in patch['add']:
            kind, x, z, _ = entry[:4]
            if kind not in (0,1):
                continue
            r = placed.pop((x,z))
            entry[4:] = [r['latin'],r['dhpCm'],r['crownLimit']]
    if placed:
        raise ValueError('Unmatched tree placements')


if __name__ == '__main__':
    # Refresh just the tree attributes from a matching snapshot without moving props.
    from build import CITY, read, projection, tile_data
    folder, tile_root = map(Path, sys.argv[1:])
    inventory = read(CITY/'pilot-furniture-records.json')
    patches = read(CITY/'pilot-furniture-tiles.json')
    if inventory['dates']['trees'] != read(folder/'dates.json')['trees']:
        raise ValueError('Tree snapshot date mismatch')
    rows = inventory['rows']
    points = STRtree([Point(r['pos']) for r in rows if not r['reason']])
    infos = [t for t in read(Path('public/city/map.json'))['tiles']
             if len(points.query(Point(t['x'],t['z']), 'dwithin', 205))]
    enrich(rows, patches, read(folder/'trees.json'), tile_data(infos, tile_root), projection())
    for suffix, data in [('tiles', patches), ('records', inventory)]:
        (CITY/('pilot-furniture-'+suffix+'.json')).write_text(
            json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))+'\n')
