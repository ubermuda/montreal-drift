"""City of Montreal address points -> plain addresses, in metres east/north on the map's projection.

Usage: import_addresses.py OUT.json      (the whole island, about 346,000 rows; make_gps.py picks what is on the map)

Source: "Adresses ponctuelles", CC BY 4.0, read through the open data site's own data API.
https://donnees.montreal.ca/dataset/adresses-ponctuelles

  epsg       the projection of x and y (NAD83 / MTM zone 8)
  streets    { "rue Peel": [[first number, last number, x, y], ...], ... }
"""
import json, sys, time, urllib.request
from collections import defaultdict

API = 'https://donnees.montreal.ca/api/3/action/datastore_search?resource_id=fed5fd02-5535-458e-b13f-66e7a31a6d78&sort=_id&limit={}&offset={}'
PAGE = 32000  # the most the API gives at once
SIDE = {'E': 'Est', 'O': 'Ouest', 'N': 'Nord', 'S': 'Sud'}  # X means none

def main(out_file):
    streets, seen, total, skipped = defaultdict(list), 0, 1, 0
    while seen < total:
        request = urllib.request.Request(API.format(PAGE, seen), headers={'User-Agent': 'map-build-script'})
        with urllib.request.urlopen(request, timeout=120) as r: result = json.load(r)['result']
        rows, total = result['records'], result['total']
        if not rows: raise SystemExit(f'The API stopped after {seen} of {total} rows.')
        seen += len(rows)
        for a in rows:
            try: low, high, x, y = int(a['ADDR_DE']), int(a['ADDR_A']), float(a['X']), float(a['Y'])
            except (TypeError, ValueError): skipped += 1; continue
            # "rue", "de la", "Montagne", "Ouest": the parts that exist, with no space after an apostrophe.
            parts = [a['GENERIQUE'], a['LIEN'], a['SPECIFIQUE'], SIDE.get(a['ORIENTATION'])]
            name = ' '.join(p.strip() for p in parts if p and p.strip()).replace("' ", "'").replace('’ ', '’')
            streets[name].append([min(low, high), max(low, high), round(x, 1), round(y, 1)])
        print(f'{seen} of {total}', flush=True); time.sleep(1)
    json.dump({'epsg': 32188, 'attribution': 'Addresses: Ville de Montréal (CC BY 4.0)', 'streets': {k: sorted(v) for k, v in sorted(streets.items())}}, open(out_file, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'{sum(map(len, streets.values()))} addresses on {len(streets)} streets, {skipped} without a number or a place')

if __name__ == '__main__': main(sys.argv[1])
