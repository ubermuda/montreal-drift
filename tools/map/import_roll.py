"""City of Montreal property roll -> year, floors and use of every lot, with its place in metres.

Usage: import_roll.py OUT.json      (the whole island, 515,000 units on 350,000 lots; half a minute)

Source: "Unités d'évaluation foncière", CC BY 4.0, read through the open data site's own data API.
https://donnees.montreal.ca/dataset/unites-evaluation-fonciere

  epsg    the projection of x and y (NAD83 / MTM zone 8)
  lots    [[x, y, year or 0, floors or 0, lodgings, first digit of the use code, floor area in m2], ...]; condominiums of one building are one lot
"""
import json, sys, time, urllib.request
from collections import defaultdict

FIELDS = 'MATRICULE83,ETAGE_HORS_SOL,NOMBRE_LOGEMENT,ANNEE_CONSTRUCTION,CODE_UTILISATION,CATEGORIE_UEF,SUPERFICIE_BATIMENT'
API = 'https://donnees.montreal.ca/api/3/action/datastore_search?resource_id=2b9dfc3d-91d3-48de-b32c-a2a6d9417079&sort=_id&fields=' + FIELDS + '&limit={}&offset={}'
PAGE = 32000  # the most the API gives at once

def place(number):
    """'9839-95-2395-4-001-0194' -> 298923, 5039595; past 299 the count starts again at 00"""
    a, b, c = number.split('-')[:3]; east = int(a[:2]); return (200000 if east > 50 else 300000) + east * 1000 + int(b[0]) * 100 + int(c[:2]), 5000000 + int(a[2:]) * 1000 + int(b[1]) * 100 + int(c[2:])

def whole(v):
    try: return int(float(v))
    except (TypeError, ValueError): return 0

def main(out_file):
    units, seen, total, skipped = defaultdict(list), 0, 1, 0
    while seen < total:
        request = urllib.request.Request(API.format(PAGE, seen), headers={'User-Agent': 'map-build-script'})
        with urllib.request.urlopen(request, timeout=120) as r: result = json.load(r)['result']
        rows, total = result['records'], result['total']
        if not rows: raise SystemExit(f'The API stopped after {seen} of {total} rows.')
        seen += len(rows)
        for u in rows:
            try: at = place(u['MATRICULE83'])
            except (AttributeError, ValueError, IndexError): skipped += 1; continue
            condo = u['CATEGORIE_UEF'] == 'Condominium'; year = whole(u['ANNEE_CONSTRUCTION'])
            units[at].append((year if 1600 < year < 2100 else 0, 0 if condo else whole(u['ETAGE_HORS_SOL']), whole(u['NOMBRE_LOGEMENT']), whole((u['CODE_UTILISATION'] or '0')[0]), whole(u['SUPERFICIE_BATIMENT'])))
        print(f'{seen} of {total}', flush=True); time.sleep(.5)
    lots = []
    for (x, y), mine in sorted(units.items()):
        most = max(mine, key=lambda u: (u[0] > 0, u[4])); lots.append([x, y, most[0], max(u[1] for u in mine), sum(u[2] for u in mine), most[3], sum(u[4] for u in mine)])
    json.dump({'epsg': 32188, 'attribution': 'Property roll: Ville de Montréal (CC BY 4.0)', 'lots': lots}, open(out_file, 'w'), separators=(',', ':'))
    print(f'{len(lots)} lots, {skipped} units without a place')

if __name__ == '__main__': main(sys.argv[1])
