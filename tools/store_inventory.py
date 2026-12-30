"""Compile cached Overpass extracts into a standalone Compendium snapshot.

Usage and licensing: docs/store-inventory.md. No tile or game data is written.
"""
import gzip
from itertools import chain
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
                'car_rental car_wash bureau_de_change money_transfer internet_cafe nightclub clinic dentist veterinary driving_school theatre casino language_school studio music_school spa'.split())
INACTIVE = set('no vacant empty disused abandoned demolished closed former construction '
               'proposed removed razed derelict'.split())
BUSINESS_TYPES = ('node', 'way', 'relation', 'mtl', 'food')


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
    if tags.get('access') in ('no', 'private') or tags.get('building') in ('house', 'detached', 'residential', 'apartments'):
        return ''
    if shop in ('mall', 'shopping_centre', 'shopping_center'):
        return ''
    if shop and shop != 'yes':
        return shop
    if amenity in AMENITIES or shop:
        return amenity if amenity in AMENITIES else shop
    for key in ('office', 'craft', 'industrial'):
        if key in tags:
            if tags[key] in INACTIVE or tags[key] in ('government', 'political_party', 'diplomatic', 'religion'):
                return ''
            return key + '/' + tags[key]
    if tags.get('man_made') == 'works':
        return 'works'
    if tags.get('tourism') in ('hotel', 'motel', 'hostel'):
        return tags['tourism']
    if tags.get('leisure') in ('fitness_centre', 'bowling_alley', 'amusement_arcade', 'escape_game', 'dance', 'trampoline_park'):
        return tags['leisure']
    for key in ('building', 'landuse'):
        if tags.get(key) in ('office', 'commercial', 'retail', 'industrial', 'warehouse', 'factory'):
            return 'site/' + tags[key]
    return ''


def point(item, project):
    if item['type'] in ('node', 'mtl', 'food'):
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
            if item['type'] not in BUSINESS_TYPES or not tags:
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



def business_type(kind):
    if kind.startswith('office/') or kind in ('site/office', 'Services professionnels', "Services d'affaires"):
        return 'Office'
    if kind.startswith(('industrial/', 'Entrepôt', 'Usine')) or kind in ('works', 'site/industrial', 'site/factory', 'site/warehouse'):
        return 'Industrial'
    if kind.startswith('site/'):
        return 'Commercial site'
    if kind.startswith('craft/'):
        return 'Workshop'
    return 'Storefront or service'


def public_name(name):
    # Only trade labels. Reject contact strings, professional titles and placeholders.
    if fold(name) in INACTIVE | {'vacant', 'alouer', 'localvacant', 'inconnu', 'nd', 'aucun', 'sansnom', 'nonidentifie', 'na', 'anonyme'}:
        return False
    return bool(re.search(r'[^\W\d_]', name)) and not re.search(
        r'@|https?://|www\.|^(?:dr|dre|me|mre|docteur|maître|mme)\b|\d{3}[-. ]\d{3}[-. ]\d{4}', name, re.I)


def match_name(name):
    simplified = re.sub(r'^restaurant\s+|\s+(?:inc|ltée|ltd|senc)\.?$', '', name, flags=re.I)
    return fold(simplified)


FIXED = re.compile(r'^(Restaurant|Épicerie|Bar |Magasin à rayons|Casse-croûte|Pâtisserie|Boucherie|Boulangerie|Supermarché|Charcuterie|Brasserie|Aliments naturels|Entrepôt|Confiserie|Poissonnerie|Usine|Café,|Noix)')


def fixed_business(kind):
    return FIXED.match(kind or '') and not re.search('mobile|domicile|itinérant', kind, re.I)


def closure_key(name, address):
    # A change of operator is not evidence the shop closed.
    return match_name(name), fold(re.sub(r' (ouest|est)$', lambda m: ' '+m[1][0], clean(address).lower()))


def municipal(folder):
    stamps = json.loads((folder/'stamps.json').read_text())
    food = json.loads((folder/'food.json').read_text())
    closed, opened = set(), set()
    for record in food:
        if fixed_business(record['type']) and record['name'] and record['address'] and record['statut'] in ('Ouvert', 'Fermé'):
            target = opened if record['statut'] == 'Ouvert' else closed
            target.add(closure_key(record['name'], record['address']))
    closed -= opened
    for source, filename in [('mtl', 'occupancy'), ('food', 'food')]:
        records = food if source == 'food' else json.loads((folder/'occupancy.json').read_text())
        for r in records:
            if source == 'mtl':
                if r['USAGE1'] == 'VACANT' or r['VACANT_A_LOUER'] == 'Oui':
                    continue
                name, kind, key = r['NOM_ETAB'], r['USAGE1'], r['ID'].strip('{}')
                lon, lat, address = r['LONG'], r['LAT'], r['ADRESSE']
                if name and address and closure_key(name, address) in closed:
                    continue
                unit, level = r['SUITE'], r['ETAGE']
            else:
                name, kind, key = r['name'], r['type'], r['business_id']
                if not fixed_business(kind):
                    continue
                if r['statut'] != 'Ouvert':
                    continue
                lon, lat, address = r['longitude'], r['latitude'], r['address']
                unit = level = ''
            if not (name and kind and lon and lat and address):
                continue
            number, _, street = clean(address).partition(' ')
            if not street or not number[:1].isdigit():
                continue
            tags = {'addr:street':street, 'addr:housenumber':number, 'addr:unit':unit or '', 'level':level or ''}
            yield stamps[filename], dict(type=source, id=key, lon=float(lon), lat=float(lat), tags=tags), clean(name), clean(kind)


def branch_group(key):
    # Use short keys only for candidate lookup. Matching still checks the address.
    return re.sub(r'^(?:boulangerie|patisserie|pharmacie|epicerie|depanneur|librairie|brasserie)(?=.{5})', '', key)


def same_branch(a, b):
    if a['nameKey'] != b['nameKey']:
        # Require one unprefixed name. Pharmacy X and Bakery X are different.
        if branch_group(a['nameKey']) not in (a['nameKey'], b['nameKey']):
            return False
        if a['type'] == b['type'] or not a['number'] or a['number'] != b['number']:
            return False
        if not a['street'] or a['street'] != b['street']:
            return False
    if a['type'] != b['type'] and {a['type'], b['type']} & {'mtl', 'food'}:
        if any(a[k] and b[k] and a[k] != b[k] for k in ('unit', 'number')):
            return False
        same_number = a['number'] and a['number'] == b['number']
        return math.hypot(a['x'] - b['x'], a['z'] - b['z']) <= (50 if same_number else 15)
    if a['unit'] != b['unit'] or a['level'] != b['level']:
        return False
    if any(a[k] and b[k] and a[k] != b[k] for k in ('ref', 'street', 'number')):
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
        matches = groups[branch_group(row['nameKey'])]
        match = next((r for r in matches if same_branch(row, r)), None)
        if match is None:
            matches.append(row)
            continue
        match['duplicates'].append(row['key'])
        if row['address'] and (not match['address'] or (not match['number'] and row['number'])):
            match['address'] = row['address']
            match['addressSource'] = row['key']
            for k in ('number', 'street', 'unit'):
                match[k] = row[k]
    return [row for group in groups.values() for row in group]


def compile_rows(files, manifest, area, extra=()):
    project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    ox, oy = map(round, project(*area['centre'][::-1]))
    size = manifest['tileSize']
    def tile(x, z):
        return math.floor(x / size), math.floor(-z / size)
    playable = {tile(t['x'], t['z']) for t in manifest['tiles']}
    labels = manifest['labels']
    rows = []
    for stamp, item, name, kind in chain(candidates(files), extra):
        if not public_name(name):
            continue
        p = point(item, project)
        if p is None:
            continue
        x, z = round(p[0] - ox, 1), round(oy - p[1], 1)
        if tile(x, z) not in playable:
            continue
        tags = item['tags']
        if kind.startswith(('office/', 'craft/')) or kind in ('Services professionnels', 'dentist', 'clinic', 'Soins personnels'):
            # Avoid bare practitioner names. Require evidence of a commercial label for short names.
            if len(name.split()) == 2 and not re.search(
                    r'clinique|inc\b|bureau|salon|coiffure|groupe|service|studio|centre|spa|banque|assurance|cabinet|barbier|design|avocats|immobilier|dentaire|consult|construction|agence|garage|barber|technolog|notaires|santé|institut|optique|\d|[&+]', name, re.I):
                continue
        street = clean(tags.get('addr:street', ''))
        number = clean(tags.get('addr:housenumber', ''))
        unit = clean(tags.get('addr:unit', ''))
        address = (number + ' ' + street).strip() if street else ''
        if address and unit:
            address += ' · ' + unit
        label = min(labels, key=lambda a: (x-a[1])**2 + (z-a[2])**2)[0]
        rows.append(dict(key=f"{item['type']}:{item['id']}", type=item['type'], id=item['id'],
                         name=name, nameKey=match_name(name), businessType=business_type(kind), kind=kind, brand=clean(tags.get('brand', '')),
                         street=fold(street), number=fold(number), unit=fold(unit),
                         level=tags.get('level', tags.get('addr:floor', '')), ref=tags.get('ref', ''),
                         address=address, addressSource='', area=label, x=x, z=z, stamp=stamp,
                         duplicates=[]))
    return distinct(rows)


def main(folder, output):
    files = [folder / 'businesses.raw.json']
    manifest = json.loads((ROOT / 'public/city/map.json').read_text())
    area = json.loads((ROOT / 'tools/map/areas/central.json').read_text())
    rows = compile_rows(files, manifest, area, municipal(folder))
    if not rows:
        raise SystemExit('No stores inside the playable map')
    fields = 'key name kind brand address area x z stamp duplicates addressSource businessType'.split()
    data = dict(version=2, stamps=json.loads((folder/"stamps.json").read_text()), attribution='© OpenStreetMap contributors', license='ODbL 1.0',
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
