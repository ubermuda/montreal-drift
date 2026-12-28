"""Plain city description + plain addresses -> what the GPS searches and finds its way with. Knows nothing about data sources.

Usage: make_gps.py CITY.json ADDRESSES.json OUT.json

Unlike roads.json (traffic), this keeps lanes, dead ends and narrow streets: anything the car fits through.
Coordinates are the game's: +x east, +z south. "Steps" means each number is the difference from the one before.
  names    street names
  nodes    where streets meet or end: [x, z, x, z, ...] in decimetres, as steps
  edges    [name or -1, kind, one-way 0/1, from node, to node, then the bends between: x, z, ... in decimetres, as steps from the first node]
  kinds    what an edge's kind number means
  streets  [label, name or -1, [first number, last minus first, x, z, ...]] in metres, all four as steps except the second
  places   [name, kind, x, z] in metres
"""
import json, re, sys, unicodedata
from collections import Counter, defaultdict
from pyproj import Transformer
from import_osm import cover
from shapely import STRtree, prepare
from shapely.geometry import LineString, Point, Polygon

EDGE = 5    # metres to keep away from the edge of the map, where the car is stopped
KINDS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'raceway']
DULL = {'bicycle_rental', 'charging_station', 'artwork', 'information', 'parking', 'bicycle_parking', 'parking_entrance', 'atm', 'vending_machine', 'toilets', 'bench',
        'post_box', 'waste_basket', 'recycling', 'telephone', 'drinking_water', 'shelter', 'car_sharing', 'loading_dock', 'vacant', 'yes', 'bicycle_repair_station'}
# The hand-made landmarks in the area file, by model. Several names, because people search in either language.
LANDMARKS = {'marche': ['Marché Bonsecours'], 'chapel': ['Chapelle Notre-Dame-de-Bon-Secours'], 'basilica': ['Basilique Notre-Dame', 'Notre-Dame Basilica'], 'cityhall': ['Hôtel de Ville', 'City Hall'],
             'villemarie': ['Place Ville Marie'], 'cross': ['Croix du Mont-Royal', 'Mount Royal Cross'], 'clock': ["Tour de l'Horloge", 'Clock Tower'],
             'sunlife': ['Édifice Sun Life', 'Sun Life Building'], 'bell': ['Centre Bell', 'Bell Centre'], 'cathedral': ['Cathédrale Marie-Reine-du-Monde', 'Mary, Queen of the World Cathedral'],
             'windsor': ['Gare Windsor', 'Windsor Station'], 'pelletier': ['Salle Wilfrid-Pelletier', 'Place des Arts'], 'theatre': ['Théâtre Maisonneuve'],
             'maisonneuve': ['Marché Maisonneuve'], 'habitat': ['Habitat 67'], 'stadium': ['Stade olympique', 'Olympic Stadium'], 'viau': ['Biscuiterie Viau', 'Viau Biscuit Factory'], 'olympictower': ['Tour de Montréal', 'Montreal Tower'],
             'gauchetiere': ['1000 De La Gauchetière'], 'rene1250': ['1250 René-Lévesque'], 'bourse': ['Tour de la Bourse', 'Stock Exchange Tower'], 'cibc': ['Tour CIBC', 'CIBC Tower'],
             'champlain': ['Château Champlain'], 'canadiens1': ['Tour des Canadiens'], 'canadiens2': ['Tour des Canadiens 2'], 'canadiens3': ['Tour des Canadiens 3'],
             'nationale': ['Place Banque Nationale', 'National Bank Place', 'BNC'], 'victoria': ['Victoria sur le Parc'], 'skyla': ['Skyla'], 'maestriaA': ['Maestria'], 'maestriaB': ['Maestria B'],
             'phillips': ['1 Square Phillips'], 'manuvie': ['Maison Manuvie', 'Manulife Place'], 'deloitte': ['Tour Deloitte', 'Deloitte Tower'], 'kpmg': ['Tour KPMG', 'KPMG Tower'],
             'mcgill1501': ['1501 McGill College'], 'hydro': ['Hydro-Québec'], 'desjardins': ['Complexe Desjardins'], 'avenue': ["L'Avenue"], 'placedarmes': ["500 Place d'Armes"],
             'royale': ['Tour de la Banque Royale', 'Old Royal Bank Building'], 'radiocanada': ['Ancienne tour de Radio-Canada', 'Old Radio-Canada Tower'], 'chum': ['CHUM'], 'ring': ["L'Anneau", 'The Ring']}

def fold(name): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', name.lower()).encode('ascii', 'ignore').decode())

def main(city_file, address_file, out_file):
    city = json.load(open(city_file)); area = city['area']; ox, oy = city['origin']
    inside = cover(area).buffer(-EDGE, join_style='mitre'); prepare(inside)

    # --- Streets, cut where they meet
    pieces = []
    for s in city['streets']:
        if s['kind'] not in KINDS: continue
        cut = LineString(s['line']).intersection(inside)
        for l in getattr(cut, 'geoms', [cut]):
            if l.geom_type == 'LineString' and l.length > 0.5: pieces.append((s, [(round(x, 2), round(y, 2)) for x, y in l.coords]))
    uses = Counter()
    for _, pts in pieces:
        for i, p in enumerate(pts): uses[p] += 1 if i in (0, len(pts) - 1) else 2
    solid = STRtree([Polygon(b['rings'][0], b['rings'][1:]).buffer(0) for b in city['buildings'] if b['base'] < 3])
    edges, blocked = [], []
    for s, pts in pieces:
        run = [pts[0]]
        for i, p in enumerate(pts[1:], 1):
            run.append(p)
            if uses[p] > 2 or i == len(pts) - 1:
                track = LineString(run).buffer(0.95)
                into = sum(track.intersection(solid.geometries[k]).area for k in solid.query(track))
                (blocked if into > 0.5 else edges).append((s, run)); run = [p]

    # Keep the largest network that hangs together, so that there is always a way.
    boss = {}
    def find(p):
        while boss.setdefault(p, p) != p: boss[p] = boss[boss[p]]; p = boss[p]
        return p
    for _, run in edges: boss[find(run[0])] = find(run[-1])
    size = Counter()
    for _, run in edges: size[find(run[0])] += LineString(run).length
    whole = size.most_common(1)[0][0]; cut_off = [e for e in edges if find(e[1][0]) != whole]; edges = [e for e in edges if find(e[1][0]) == whole]

    names, nodes, flat, last, out = {}, {}, [], (0, 0), []
    dm = lambda p: (round(p[0] * 10), round(-p[1] * 10))
    for s, run in edges:
        for p in (run[0], run[-1]):
            if p in nodes: continue
            nodes[p] = len(nodes); q = dm(p); flat += [q[0] - last[0], q[1] - last[1]]; last = q
        bends, at = [], dm(run[0])
        for p in LineString(run).simplify(0.15).coords[1:-1]: q = dm(p); bends += [q[0] - at[0], q[1] - at[1]]; at = q
        out.append([names.setdefault(s['name'], len(names)) if s['name'] else -1, KINDS.index(s['kind']), int(s['oneway']), nodes[run[0]], nodes[run[-1]], *bends])

    # --- Addresses on the map. Where the street map knows the street, its spelling is used.
    book = json.load(open(address_file)); known = {fold(n): n for n in names}; streets, count, other = [], 0, 0
    move = Transformer.from_crs(book['epsg'], area['epsg'], always_xy=True)
    for name, rows in book['streets'].items():
        if not name: continue
        xs, ys = move.transform([r[2] for r in rows], [r[3] for r in rows])
        here = [(r[0], r[1], round(x - ox), round(oy - y)) for r, x, y in zip(rows, xs, ys) if inside.contains(Point(x - ox, y - oy))]
        if not here: continue
        same = known.get(fold(name)); numbers, was = [], (0, 0, 0)
        for low, high, x, z in here: numbers += [low - was[0], high - low, x - was[1], z - was[2]]; was = (low, x, z)
        streets.append([same or name[0].upper() + name[1:], names[same] if same else -1, numbers]); count += len(here); other += 0 if same else len(here)

    # --- Places: shops and sights, metro stations, and buildings with a name
    places, seen = [], defaultdict(list)
    def add(name, kind, x, y, apart=250):
        key = fold(name)
        if not key or not inside.contains(Point(x, y)) or any(abs(x - a) + abs(y - b) < apart for a, b in seen[key]): return
        seen[key].append((x, y)); places.append([name, kind, round(x), round(-y)])
    spot = {b['id']: Polygon(b['rings'][0]).representative_point() for b in city['buildings']}; place = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    for model, l in area.get('landmarks', {}).items():
        if 'at' in l: x, y = place(*l['at'][::-1]); p = Point(x - ox, y - oy)
        else: p = spot.get(l['building'])
        if p is None or model not in LANDMARKS: print(f'  landmark {model} has no name or place for the GPS'); continue
        for name in LANDMARKS[model]: add(name, 'landmark', p.x, p.y)
    for x, y, name in city['metro']:
        if name and fold(name) not in known: add(re.sub(r'^(Station|Métro) | \(.*\)$', '', name), 'metro', x, y, 900)  # one entrance is enough; some are only called after their street
    for name, kind, x, y in city['places']:
        if kind not in DULL: add(name, kind.split(';')[0], x, y)
    for b in city['buildings']:
        if b['name']: p = Polygon(b['rings'][0]).representative_point(); add(b['name'], 'building', p.x, p.y)

    json.dump({'attribution': book['attribution'], 'kinds': KINDS, 'names': list(names), 'nodes': flat, 'edges': out, 'streets': streets, 'places': places},
              open(out_file, 'w'), ensure_ascii=False, separators=(',', ':'))
    def some(es):  # the longest few names
        by = Counter()
        for s, r in es: by[s['name']] += LineString(r).length
        return ', '.join(f'{n} {d:.0f} m' for n, d in by.most_common(12) if n) or 'none with a name'
    km = lambda es: sum(LineString(r).length for _, r in es) / 1000
    print(f"gps: {len(out)} edges ({km(edges):.0f} km), {len(nodes)} nodes, {count} addresses on {len(streets)} streets ({other} on streets the map spells otherwise or lacks), {len(places)} places")
    print(f"  left out: {km(blocked):.1f} km through buildings ({some(blocked)}), "
          f"{km(cut_off):.1f} km cut off from the rest ({some(cut_off)})")

if __name__ == '__main__': main(*sys.argv[1:4])
