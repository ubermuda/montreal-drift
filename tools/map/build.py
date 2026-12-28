"""Build the whole map: every block of the island, then what spans blocks (traffic, GPS, stores, the list of tiles).

Usage: build.py [--sources] [--fresh BLOCK ...]      (run through build.sh, which has the right libraries)

The island is cut into blocks of 4 km. The middle, areas/central.json, is a block of its own with the hand-made landmarks and
the city's building models; the blocks around it leave its tiles out. Each block goes through the same steps, and a step only runs
again when something it reads has changed. Sources are downloaded once, into data/blocks/. --fresh downloads some again.
"""
import hashlib, json, math, os, shutil, subprocess, sys, time, urllib.error
from concurrent.futures import ThreadPoolExecutor
from shapely import prepare
from shapely.geometry import LineString, box
from shapely.ops import polygonize, unary_union
from pyproj import Transformer
import import_osm

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = 'public/city'; DATA = 'data/blocks'
MODELS = os.environ.get('MODELS', 'data/vm_2020_dwg_-sans_texture.zip')

def run(script, *args):
    r = subprocess.run([sys.executable, os.path.join(HERE, script), *args], capture_output=True, text=True)
    if r.returncode: raise SystemExit(f'{script} {" ".join(args)}\n{r.stdout[-2000:]}\n{r.stderr[-4000:]}')
    return r.stdout.strip()

def digest(*files):
    h = hashlib.sha256()
    for f in files: h.update(open(f, 'rb').read())
    return h.hexdigest()

def step(out, script, args, reads):
    """Run a script unless its result is there and was made from the same files."""
    mark = digest(os.path.join(HERE, script), os.path.join(HERE, 'import_osm.py'), *reads); note = out + '.from'
    if os.path.exists(out) and os.path.exists(note) and open(note).read() == mark: return None
    said = run(script, *args); open(note, 'w').write(mark); return said

def land(area, central):
    """Outline of the island from OpenStreetMap, in map metres."""
    file = f'{DATA}/land.json'
    if not os.path.exists(file):
        import_osm.ask('[out:json][timeout:120];(' + ''.join('{}({});'.format(*w.split('/')) for w in area['land']) + ');out geom;', file)
    to = Transformer.from_crs(4326, central['epsg'], always_xy=True).transform; ox, oy = import_osm.origin(central); shapes = []
    for e in json.load(open(file))['elements']:
        lines = [m['geometry'] for m in e['members'] if m['role'] == 'outer' and m.get('geometry')] if e['type'] == 'relation' else [e['geometry']]
        lines = [LineString([(x - ox, y - oy) for x, y in (to(p['lon'], p['lat']) for p in l)]) for l in lines]
        shapes += list(polygonize(unary_union(lines)))
    return unary_union(shapes).buffer(area['shore'])

def blocks(area, central):
    """Name -> area description of every block, the middle one first."""
    size, n = central['tile'], area['block']; ground = land(area, central); prepare(ground)
    (cx, cy), (cw, ch) = [[round(v / size) for v in central['from']], central['tiles']]
    middle = {(c, r) for c in range(cx, cx + cw) for r in range(cy, cy + ch)}
    x0, y0, x1, y1 = [v / size / n for v in ground.bounds]; out = {'central': central}
    for i in range(math.floor(x0), math.ceil(x1)):
        for j in range(math.floor(y0), math.ceil(y1)):
            only = [[c, r] for r in range(j * n, j * n + n) for c in range(i * n, i * n + n)
                    if (c, r) not in middle and ground.intersects(box(c * size, r * size, c * size + size, r * size + size))]
            if not only: continue
            # As small as the tiles it keeps.
            cs, rs = [c for c, _ in only], [r for _, r in only]
            out[f'{i}_{j}'] = {**{k: central[k] for k in ('centre', 'epsg', 'tile')}, 'name': f'{i}_{j}', 'from': [min(cs) * size, min(rs) * size],
                               'tiles': [max(cs) - min(cs) + 1, max(rs) - min(rs) + 1], 'only': only, 'spawn': None}
    # Landmarks outside the middle go to the block they stand in.
    to = Transformer.from_crs(4326, central['epsg'], always_xy=True).transform; ox, oy = import_osm.origin(central)
    for model, mark in area.get('landmarks', {}).items():
        x, y = to(*mark['at'][::-1]); cell = [math.floor((x - ox) / size), math.floor((y - oy) / size)]
        next(b for b in out.values() if cell in b.get('only', [])).setdefault('landmarks', {})[model] = mark
    return out

def fetch(name, spec, fresh):
    """The sources of one block. One at a time: these are shared public servers."""
    base = f'{DATA}/{name}'; area = f'{base}.area.json'; text = json.dumps(spec, ensure_ascii=False, indent=1)
    where = json.dumps([spec[k] for k in ('centre', 'epsg', 'tile', 'from', 'tiles')]); mark = f'{base}.where'
    if fresh or not os.path.exists(mark) or open(mark).read() != where:
        for f in ('raw.json', 'laser.npz', 'survey.npz', 'city.json.from'):
            if os.path.exists(f'{base}.{f}'): os.remove(f'{base}.{f}')
        open(mark, 'w').write(where)
    if not os.path.exists(area) or open(area).read() != text: open(area, 'w').write(text)
    if not os.path.exists(f'{base}.raw.json'):
        for wait in (0, 30, 60, 120, 240, None):
            try: import_osm.download(spec, f'{base}.part'); json.load(open(f'{base}.part')); break
            except (urllib.error.URLError, TimeoutError, ValueError, ConnectionError) as e:
                if wait is None: raise
                print(f'  {name}: {e}, trying again', flush=True); time.sleep(wait + 10)
        os.rename(f'{base}.part', f'{base}.raw.json'); time.sleep(5)
    if not os.path.exists(f'{base}.laser.npz'): run('survey_laser.py', area, f'{base}.part.npz'); os.rename(f'{base}.part.npz', f'{base}.laser.npz')
    if name == 'central' and not os.path.exists(f'{base}.survey.npz'):
        if not os.path.exists(MODELS): raise SystemExit(f"Put the city's building models at {MODELS} (see tools/map/README.md).")
        run('survey_dwg.py', area, MODELS, f'{base}.survey.npz')

def describe(name):
    """City description of one block, with measured heights."""
    b = f'{DATA}/{name}'; survey = f'{b}.survey.npz' if name == 'central' else '-'
    if step(f'{b}.city.json', 'import_osm.py', [f'{b}.area.json', f'{b}.raw.json', f'{b}.city.json'], [f'{b}.area.json', f'{b}.raw.json', os.path.join(HERE, 'apply_survey.py')]) is not None:
        try: run('apply_survey.py', f'{b}.city.json', survey, f'{b}.laser.npz')
        except BaseException: os.remove(f'{b}.city.json.from'); raise

def widths(names):
    """A street that runs through several blocks was narrowed to the walls of each. Give it the narrowest width everywhere, or its kerbs would jump."""
    cities = {n: json.load(open(f'{DATA}/{n}.city.json')) for n in names}; least = {}
    for c in cities.values():
        for s in c['streets']: least[s['id']] = min(s['width'], least.get(s['id'], 99))
    for n, c in cities.items():
        wrong = [s for s in c['streets'] if s['width'] != least[s['id']]]
        for s in wrong: s['width'] = least[s['id']]
        if wrong: json.dump(c, open(f'{DATA}/{n}.city.json', 'w'), ensure_ascii=False)

def make(name):
    """The tiles of one block."""
    b = f'{DATA}/{name}'; began = time.time()
    said = step(f'{b}/map.json', 'make_tiles.py', [f'{b}.city.json', b], [f'{b}.city.json'])
    if said is not None: print(f'{name}: {said.splitlines()[-2]} ({time.time() - began:.0f} s)', flush=True)

def main(fresh):
    os.makedirs(DATA, exist_ok=True); central = json.load(open(f'{HERE}/areas/central.json')); area = json.load(open(f'{HERE}/areas/montreal.json'))
    todo = blocks(area, central); print(f'{len(todo)} blocks, {sum(len(b.get("only", [])) for b in todo.values()) + math.prod(central["tiles"])} tiles', flush=True)
    for k, (name, spec) in enumerate(todo.items()): fetch(name, spec, name in fresh); print(f'sources {k + 1}/{len(todo)}: {name}', flush=True)
    if '--sources' in sys.argv: return
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 4) - 4)) as pool: list(pool.map(describe, todo)); widths(todo); list(pool.map(make, todo))
    print(run('join.py', DATA, OUT, *todo))

if __name__ == '__main__': main([a for a in sys.argv[1:] if not a.startswith('-')])
