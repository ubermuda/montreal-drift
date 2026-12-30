"""Build the offline bank lookup. See docs/banks.md."""
import gzip
import json
import math
import re
import sys

import osmium
from store_inventory import ROOT, compile_rows, eligible


def extract(path):
    stamp = osmium.io.Reader(path).header().get('osmosis_replication_timestamp')
    filt = osmium.filter.TagFilter(('amenity', 'atm'))
    for obj in osmium.FileProcessor(path).with_locations().with_filter(filt):
        tags = dict(obj.tags)
        # Reuse the business inventory's access, closure and lifecycle checks.
        if not eligible(dict(tags, amenity='bank'), stamp[:10]):
            continue
        name = tags.get('name') or tags.get('brand') or tags.get('operator')
        name = name or 'Guichet automatique'
        item = dict(id=obj.id, tags=tags)
        if obj.is_node():
            item.update(type='node', lon=obj.location.lon, lat=obj.location.lat)
        elif obj.is_way():
            item.update(type='way', geometry=[dict(lon=n.lon, lat=n.lat) for n in obj.nodes])
        else:
            continue
        yield stamp, item, name, 'atm'


def mapped(path):
    manifest = json.loads((ROOT / 'public/city/map.json').read_text())
    area = json.loads((ROOT / 'tools/map/areas/central.json').read_text())
    return compile_rows([], manifest, area, extract(path))


BRANDS = {
    'Desjardins': r'desjardins|caisse portugaise',
    'RBC': r'\brbc\b|banque royale',
    'TD': r'\btd\b|canada trust',
    'BMO': r'\bbmo\b|banque de montr[ée]al',
    'CIBC': r'\bcibc\b',
    'Banque Nationale': r'banque nationale|\bbnc\b',
    'Banque Scotia': r'scotia',
    'Banque Laurentienne': r'banque laurentienne',
}


def make(key, name, brand, address, area, x, z, duplicates, atm=False):
    for label, pattern in BRANDS.items():
        if re.search(pattern, brand or name, re.I):
            brand = label
            break
    kind = 'atm' if atm else 'caisse' if brand in ('Desjardins', 'UNI') or 'Credit Union' in name else 'bank'
    prefix = 'store:' if key.startswith('mtl:') else 'store:osm:'
    return dict(id=prefix + key, name=name, brand=brand or ('' if atm else name),
                kind=kind, address=address, area=area, x=x, z=z, sources=[key, *duplicates])


def combine(points):
    stores = json.loads(gzip.decompress((ROOT / 'src/city/store-inventory.bin').read_bytes()))
    rows, city = [], []
    # The business snapshot supersedes older bank tags. Fold two close
    # Desjardins pairs into their better documented pins (see docs/banks.md).
    aliases = {'node:4478241626': 'node:9165820500', 'node:303687969': 'node:12105379721'}
    for key, name, category, brand, address, area, x, z, _, duplicates, *_ in stores['rows']:
        # Former caisse, now Centre Hortense-Duclos. See docs/banks.md.
        if key == 'mtl:f5a2ddbe-5cb7-478a-b984-d4ce56444918':
            continue
        if category == 'bank' and name not in ('HSBC', 'Western Union'):
            if key not in aliases:
                rows.append(make(key, name, brand, address, area, x, z, duplicates))
        elif key.startswith('mtl:') and category == 'Services aux consommateurs' and address and re.fullmatch(
                r'Banque (TD|RBC|Nationale|Scotia|CIBC|Laurentienne)|RBC Banque Royale|BMO Banque de Montr[ée]al( ATM)?|(Caisse )?Desjardins', name, re.I):
            city.append(make(key, name, brand, address, area, x, z, duplicates, name.endswith(' ATM')))
    for row in rows:
        row['sources'].extend(k for k, target in aliases.items() if target == row['sources'][0])
    for p in points:
        # Indoor pin predates the centre's opening. Continued access unconfirmed.
        if p['key'] == 'node:12821052855':
            continue
        if not re.search('bitcoin|instacoin|crypto|localcoin', p['name'], re.I):
            rows.append(make(p['key'], p['name'], p['brand'], p['address'], p['area'],
                             p['x'], p['z'], p['duplicates'], True))
    for item in city:
        peers = [r for r in rows if r['brand'] == item['brand'] and r['kind'] == item['kind']]
        match = min(peers, key=lambda r: distance(r, item), default=None)
        if match and distance(match, item) <= 100:
            if distance(match, item) <= 35:
                match['sources'].extend(item['sources'])
            continue
        # A municipal tenant at an ATM-only site doesn't establish a branch.
        if any(r['kind'] == 'atm' and r['brand'] == item['brand'] and distance(r, item) <= 35 for r in rows):
            continue
        rows.append(item)
    return rows


def distance(a, b):
    return math.hypot(a['x'] - b['x'], a['z'] - b['z'])


if __name__ == '__main__':
    rows = combine(mapped(sys.argv[1]))
    output = ROOT / 'src/city/banks.json'
    output.write_text('[\n' + ',\n'.join(json.dumps(row, ensure_ascii=False) for row in rows) + '\n]\n')
    print(len(rows), 'locations')
