"""Put the finished blocks together: one folder of tiles for the game, and one city description for what spans blocks.

Usage: join.py BLOCKS_DIR OUT_DIR NAME ...      (called by build.py; the first name wins where blocks overlap)

The new folder is swapped in at the end, so a page that is open never sees half a map.
Tiles of the first block go in the folder itself, all others in outer/, which is not in git: too big, and made from the same scripts.
overview.json is what the enlarged map (M) shows: { land, parks: outlines as [x, z, ...], streets: [name, kind, [x, z, ...]] }, metres.
"""
import json, os, shutil, subprocess, sys
from collections import defaultdict
from pyproj import Transformer
from shapely.geometry import LineString, Polygon
from shapely.ops import linemerge, unary_union
from build import land

HERE = os.path.dirname(os.path.abspath(__file__))

BIG = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')

def overview(everything, greens, wide):
    parts = lambda g: [p for p in getattr(g, 'geoms', [g]) if not p.is_empty]; flat = lambda line: [round(v) for x, y in line.coords for v in (x, -y)]
    same = defaultdict(list)
    for s in everything['streets']:
        if s['kind'] in BIG: same[s['name'] or '', s['kind']].append(LineString(s['line']))
    streets = [[name or None, kind, flat(l.simplify(5))] for (name, kind), lines in sorted(same.items()) for l in parts(linemerge(lines) if len(lines) > 1 else lines[0])]
    parks = unary_union(greens).buffer(8).buffer(-8).simplify(12)
    return {'land': [flat(r) for p in parts(land(wide, everything['area']).buffer(-wide['shore']).simplify(10)) for r in (p.exterior, *p.interiors)],
            'parks': [flat(p.exterior) for p in parts(parks) if p.area > 15000], 'streets': streets}

def main(data, out_dir, *names):
    fresh = out_dir + '.new'; shutil.rmtree(fresh, ignore_errors=True); os.makedirs(f'{fresh}/outer'); greens = []
    wide = json.load(open(f'{HERE}/areas/montreal.json')); whole, everything, owner = None, None, {}
    for name in names:
        part = json.load(open(f'{data}/{name}/map.json')); city = json.load(open(f'{data}/{name}.city.json')); size = part['tileSize']
        for t in part['tiles']:
            owner[tuple(map(int, t['file'][:-5].split('_')))] = name; source = f'{data}/{name}/{t["file"]}'
            if name != names[0]: t['file'] = 'outer/' + t['file']
            shutil.copyfile(source, f'{fresh}/{t["file"]}')
        greens += [Polygon(r[0]).buffer(0) for k in ('green', 'wood') for r in city[k] if len(r[0]) > 2]
        mine = lambda x, y: owner.get((int(x // size), int(y // size))) == name
        if whole is None: whole, everything = part, {**city, **{k: [] for k in ('buildings', 'streets', 'junctions', 'signals', 'metro', 'places')}}; known = set()
        else: whole['tiles'] += part['tiles']; whole['landmarks'] += part['landmarks']; everything['area'].setdefault('landmarks', {}).update(city['area'].get('landmarks', {}))
        everything['buildings'] += [b for b in city['buildings'] if not b.get('near')]
        everything['streets'] += [s for s in city['streets'] if s['id'] not in known]; known |= {s['id'] for s in city['streets']}
        for k in ('signals', 'metro', 'junctions'): everything[k] += [p for p in city[k] if mine(*p[:2])]
        everything['places'] += [p for p in city['places'] if mine(*p[2:4])]
    area = everything['area']; cols, rows = [k[0] for k in owner], [k[1] for k in owner]
    area.update({'from': [min(cols) * size, min(rows) * size], 'tiles': [max(cols) - min(cols) + 1, max(rows) - min(rows) + 1], 'only': sorted(map(list, owner))})
    to = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    for text, (lat, lon) in wide['labels'].items():
        x, y = to(lon, lat); whole['labels'].append([text, round(x - everything['origin'][0]), round(everything['origin'][1] - y)])
    save = lambda what, file: json.dump(what, open(f'{fresh}/{file}', 'w'), ensure_ascii=False, separators=(',', ':'))
    save(overview(everything, greens, wide), 'overview.json')
    merged = f'{data}/all.city.json'; json.dump(everything, open(merged, 'w'), ensure_ascii=False)
    print(f"{len(whole['tiles'])} tiles, {len(everything['buildings'])} building blocks, {sum(b['guess'] for b in everything['buildings'])} with a guessed height")
    run = lambda script, *a: print(subprocess.run([sys.executable, f'{HERE}/{script}', *a], check=True, capture_output=True, text=True).stdout.strip())
    run('make_roads.py', merged, f'{fresh}/roads'); whole['name'] = wide['name']; whole['roads'] = sorted(f[:-5] for f in os.listdir(f'{fresh}/roads')); save(whole, 'map.json')
    if not os.path.exists('data/addresses.json'): run('import_addresses.py', 'data/addresses.json')
    run('make_gps.py', merged, 'data/addresses.json', f'{fresh}/gps.json')
    run('make_stores.py', merged, f'{HERE}/areas/central.stores.json', f'{fresh}/stores.json')
    if os.path.exists(out_dir): os.rename(out_dir, out_dir + '.old')
    os.rename(fresh, out_dir); shutil.rmtree(out_dir + '.old', ignore_errors=True)

if __name__ == '__main__': main(*sys.argv[1:])
