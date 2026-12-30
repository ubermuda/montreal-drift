"""Compile cached Overpass extracts into a standalone Compendium snapshot.

Usage and licensing: docs/store-inventory.md. No tile or game data is written.
"""
import gzip
import json
import math
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[1]
AMENITIES = set('restaurant cafe fast_food bar pub ice_cream pharmacy cinema bank fuel '
                'car_rental car_wash bureau_de_change money_transfer internet_cafe nightclub'.split())
INACTIVE = set('no vacant empty disused abandoned demolished closed former construction '
               'proposed removed razed derelict'.split())
BUSINESS_TYPES = ('node', 'way', 'relation')


def clean(text):
    return ' '.join(text.split())


def fold(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.casefold()) if c.isalnum())


def eligible(tags, day):
    """An active primary tag takes precedence over unrelated historical tags."""
    shop = tags.get('shop', '').lower()
    amenity = tags.get('amenity', '').lower()
    if shop in INACTIVE or amenity in INACTIVE or any(tags.get(k) in ('yes', 'true', '1') for k in INACTIVE):
        return ''
    if tags.get('opening_hours', '').lower() in ('closed', 'off', '24/7 off'):
        return ''
    if re.fullmatch(r'\d{4}(-\d\d){0,2}', tags.get('end_date', '')) and tags['end_date'] <= day:
        return ''
    if re.fullmatch(r'\d{4}(-\d\d){0,2}', tags.get('opening_date', '')) and tags['opening_date'] > day:
        return ''
    if shop in ('mall', 'shopping_centre', 'shopping_center'):
        return ''
    if shop and shop != 'yes':
        return shop
    return amenity if amenity in AMENITIES else shop


def point(item, project):
    if item['type'] == 'node':
        return project(item['lon'], item['lat'])
    # Prefer an interior point to the bounding box centre for concave shops.
    geom = item.get('geometry', [])
    if len(geom) >= 4 and geom[0] == geom[-1] and all(geom):
        polygon = Polygon([project(p['lon'], p['lat']) for p in geom])
        if polygon.is_valid and polygon.area > 0:
            return polygon.representative_point().coords[0]
    if 'center' in item:
        return project(item['center']['lon'], item['center']['lat'])
    if 'bounds' in item:
        b = item['bounds']
        return project((b['minlon'] + b['maxlon']) / 2, (b['minlat'] + b['maxlat']) / 2)
    return None


def candidates(files):
    """Overlapping blocks can repeat an element. Prefer its latest observation."""
    latest = {}
    for path in sorted(files):
        raw = json.loads(path.read_text())
        stamp = raw['osm3s']['timestamp_osm_base']
        for item in raw['elements']:
            tags = item.get('tags', {})
            if item['type'] not in BUSINESS_TYPES or not ('shop' in tags or 'amenity' in tags):
                continue
            key = item['type'], item['id']
            if key not in latest or stamp > latest[key][0]:
                latest[key] = stamp, item
    for key, (stamp, item) in sorted(latest.items()):
        tags = item['tags']
        name = clean(tags.get('name') or tags.get('brand', ''))
        kind = eligible(tags, stamp[:10])
        if kind and fold(name) and fold(name) not in INACTIVE:
            yield stamp, item, name, kind


def same_branch(a, b):
    if a['nameKey'] != b['nameKey']:
        return False
    if any(a[k] and b[k] and a[k] != b[k] for k in ('unit', 'level', 'ref', 'street', 'number')):
        return False
    d = math.hypot(a['x'] - b['x'], a['z'] - b['z'])
    # Collapse coincident pins and likely duplicate representations of a branch.
    # Keep differently named counters even when they share a building.
    if d <= 3:
        return True
    pair = {a['kind'], b['kind']}
    if pair == {'fuel', 'convenience'}:
        return d <= 22
    if len(pair) > 1 and pair != {'restaurant', 'fast_food'}:
        return False
    same_address = all(a[k] and a[k] == b[k] for k in ('street', 'number'))
    return d <= (35 if same_address else 20 if a['type'] != b['type'] else 12)


def distinct(rows):
    groups = defaultdict(list)
    for row in sorted(rows, key=lambda r: (BUSINESS_TYPES.index(r['type']), r['id'])):
        matches = groups[row['nameKey']]
        match = next((r for r in matches if same_branch(row, r)), None)
        if match is None:
            matches.append(row)
            continue
        match['duplicates'].append(row['key'])
        if not match['number'] and row['number'] and row['street'] or not match['address'] and row['address']:
            match['address'] = row['address']
            match['addressSource'] = row['key']
            for k in ('number', 'street', 'unit'):
                match[k] = row[k]
    return [row for group in groups.values() for row in group]


def compile_rows(files, manifest, area):
    project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    ox, oy = map(round, project(*area['centre'][::-1]))
    size = manifest['tileSize']
    def tile(x, z):
        return math.floor(x / size), math.floor(-z / size)
    playable = {tile(t['x'], t['z']) for t in manifest['tiles']}
    labels = manifest['labels']
    rows = []
    for stamp, item, name, kind in candidates(files):
        p = point(item, project)
        if p is None:
            continue
        x, z = round(p[0] - ox, 1), round(oy - p[1], 1)
        if tile(x, z) not in playable:
            continue
        tags = item['tags']
        street = clean(tags.get('addr:street', ''))
        number = clean(tags.get('addr:housenumber', ''))
        unit = clean(tags.get('addr:unit', ''))
        address = (number + ' ' + street).strip() if street else ''
        if address and unit:
            address += ' · ' + unit
        label = min(labels, key=lambda a: (x-a[1])**2 + (z-a[2])**2)[0]
        rows.append(dict(key=f"{item['type']}:{item['id']}", type=item['type'], id=item['id'],
                         name=name, nameKey=fold(name), kind=kind, brand=clean(tags.get('brand', '')),
                         street=fold(street), number=fold(number), unit=fold(unit),
                         level=tags.get('level', tags.get('addr:floor', '')), ref=tags.get('ref', ''),
                         address=address, addressSource='', area=label, x=x, z=z, stamp=stamp,
                         duplicates=[]))
    return distinct(rows)


def main(folder, output):
    files = list(folder.glob('*.raw.json'))
    if not files:
        raise SystemExit('No *.raw.json extracts found')
    manifest = json.loads((ROOT / 'public/city/map.json').read_text())
    area = json.loads((ROOT / 'tools/map/areas/central.json').read_text())
    rows = compile_rows(files, manifest, area)
    if not rows:
        raise SystemExit('No stores inside the playable map')
    fields = 'key name kind brand address area x z stamp duplicates addressSource'.split()
    data = dict(version=1, attribution='© OpenStreetMap contributors', license='ODbL 1.0',
                source='https://www.openstreetmap.org/copyright',
                rows=[[r[k] for k in fields] for r in rows])
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    output.write_bytes(gzip.compress(text.encode(), compresslevel=9, mtime=0))
    print(len(rows), 'locations,', sum(bool(r['address']) for r in rows), 'with street,',
          sum(len(r['duplicates']) for r in rows), 'duplicates')
    print(Counter(r['type'] for r in rows), Counter(r['kind'] for r in rows).most_common(12))
    print(min(r['stamp'] for r in rows), max(r['stamp'] for r in rows))


if __name__ == '__main__':
    main(*map(Path, sys.argv[1:]))
