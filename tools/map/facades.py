"""Bake only wall materials, from existing blocks, their tiles and a property roll.
See docs/facades.md. Nothing here writes to the map or changes geometry.
"""
import json, re, struct, sys
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from itertools import groupby

import numpy as np
import shapely as sh
from make_tiles import noise, UNIT

GREYSTONE, RED, BUFF, SIDE, WAREHOUSE, GRAND, CONCRETE, GLASS, CONDO = range(9)  # what a building is made of, see facade.js
NOT_SHOPS = set('bicycle_rental artwork charging_station information attraction parking bicycle_parking place_of_worship public_bookcase atm social_facility community_centre childcare school university college library museum viewpoint fountain toilets theatre clinic hospital guest_house apartment townhall police fire_station'.split())


def material(b, g, tall):
    """What the building is made of. Its year and use are the city's (or its neighbour's); going from there to a material is a guess."""
    x, y = g.centroid.coords[0]; year = b.get('year'); home = b.get('what') == 1 or b['use'] == 'home'
    n = noise(b['id'] % 9973, 3); street = noise(x // 70, y // 70, 5)  # rows built together look alike
    # The roll gives some old churches the year of their last big repair.
    if b['use'] == 'stone' and re.search(r'église|church|basili|cathedral|cathédrale|chapel|sanctuaire', b.get('name') or '', re.I) and not 1945 <= (year or 0) < 1980: return GREYSTONE
    if not year: return RED if tall < 14 else CONCRETE
    if year < 1945:
        if b['use'] == 'stone': return GREYSTONE
        if tall > 25: return GRAND
        if not home and (tall > 11 or g.area > 350): return WAREHOUSE if year < 1915 or n < .4 else RED
        if home and g.area > 700 and tall > 12: return WAREHOUSE if year < 1905 else RED
        if .7 * street + .3 * n < (.42 if year < 1916 else .2): return GREYSTONE
        return RED if n < .8 else BUFF
    if year < 1964: return CONCRETE if tall > 24 and n < .5 else BUFF
    if year < 1986:
        if home: return BUFF if tall < 16 or n < .4 else CONCRETE
        return GLASS if tall > 40 and n < .45 else CONCRETE if tall > 9 else BUFF
    if not home and tall > 22: return GLASS
    if tall < 10 and n < .5: return RED
    return CONDO


def date_buildings(buildings, shapes, lots):
    """Match lots to the nearest footprint, preferring known dates and larger units."""
    ids = np.array([b['id'] for b in buildings])
    low = np.flatnonzero([b['base'] < 2 for b in buildings])
    if not len(low): return
    homes = shapes[low]
    x0, y0, x1, y1 = sh.total_bounds(homes)
    lots = lots[(lots[:, 0] > x0 - 50) & (lots[:, 0] < x1 + 50)
                & (lots[:, 1] > y0 - 50) & (lots[:, 1] < y1 + 50)]
    if not len(lots): return
    points = sh.points(lots[:, :2])
    (src, dst), distances = sh.STRtree(homes).query_nearest(points, max_distance=9, all_matches=False, return_distance=True)
    found = {}
    for a, i, distance in zip(src, low[dst], distances):
        year, _, _, use, area = lots[a, 2:]
        rank = (distance < 1, year > 0, area)
        if ids[i] not in found or rank > found[ids[i]][0]:
            found[ids[i]] = rank, year, use
    nearest = sh.STRtree(points).nearest(sh.centroid(homes))
    for i, a, distance in zip(low, nearest, sh.distance(homes, points[nearest])):
        if distance < 14: found.setdefault(ids[i], ((), lots[a, 2], lots[a, 5]))
    # For undated blocks, prefer a nearby neighbour of similar height.
    years = np.array([found.get(i, ((), 0))[1] for i in ids])
    known = low[years[low] > 0]
    missing = low[years[low] == 0]
    heights = np.array([b['top'] for b in buildings])
    a, b = sh.STRtree(shapes[known]).query(shapes[missing], predicate='dwithin', distance=120)
    a, b = missing[a], known[b]
    cost = sh.distance(shapes[a], shapes[b]) + 4 * abs(heights[a] - heights[b])
    guesses = {}
    for k in np.argsort(cost, kind='stable'):
        guesses.setdefault(ids[a[k]], years[b[k]])
    for i, building in enumerate(buildings):
        building['year'] = years[i] or guesses.get(ids[i])
        building['what'] = found.get(ids[i], ((), 0, 0))[2]


def finishes(city, lots):
    buildings = city['buildings']
    shapes = np.array([sh.Polygon(b['rings'][0], b['rings'][1:]).buffer(0) for b in buildings], dtype=object)
    date_buildings(buildings, shapes, lots)
    trade = sh.STRtree([sh.Point(x, y) for _, kind, x, y in city['places'] if kind not in NOT_SHOPS])
    tall = {}
    for b in buildings: tall[b['id']] = max(b['top'], tall.get(b['id'], 0))
    # Identify the original building by seed, height and a quantized corner.
    lookup = {}
    for b, shape in zip(buildings, shapes):
        if b.get('near') or shape.is_empty: continue
        m = material(b, shape, tall[b['id']])
        shop = b['base'] < 2 and b['top'] > 4.2 and (b.get('what') == 5 or len(trade.query(shape, 'dwithin', distance=1.5)))
        for x, y in sh.get_coordinates(shape):
            lookup[b['seed'], round(b['top'] * UNIT), round(x * UNIT), round(y * UNIT)] = m + (9 if shop else 0)
    return lookup, sh.STRtree([sh.LineString(s['line']) for s in city['streets'] if s['kind'] not in ('service', 'raceway')]), sh.STRtree(shapes[np.flatnonzero([b['base'] < 2 for b in buildings])])


def visible(a, b, streets, blocks):
    """Cast a ray from each outward-facing wall to the first street or obstruction."""
    normals = (b - a)[:, ::-1] * [1, -1]
    normals /= np.maximum(0.001, np.linalg.norm(normals, axis=1))[:, None]
    middle = (a + b) / 2
    start = middle + normals * 0.4
    rays = sh.linestrings(np.stack([start, middle + normals * 30], axis=1))
    def first(tree):
        i, j = tree.query(rays, predicate='intersects')
        hits = sh.intersection(rays[i], tree.geometries[j])
        distances = np.full(len(rays), np.inf)
        np.minimum.at(distances, i, sh.distance(sh.points(start[i]), hits))
        return distances
    return first(streets) < first(blocks)


def walls(path, x, z, lookup, streets, blocks):
    raw = path.read_bytes()
    magic, nv, ni, wide = struct.unpack_from('<4sIII', raw)
    assert magic == b'CTY1'
    v = np.frombuffer(raw, '<i2', nv * 4, 32).reshape(-1, 4)
    triangles = np.frombuffer(raw, f'<u{wide}', ni, 32 + nv * 8).reshape(-1, 3)
    # First triangle of each wall: low end, high end, low start (make_tiles.Mesh.prism).
    i, j, k = triangles.T
    take = (v[k, 3] >= 16 * 256) & (v[i, 1] == v[k, 1]) & (v[j, 1] > v[k, 1])
    a, b = v[k[take]], v[j[take]]
    origin = np.array([x, -z]) * UNIT
    start = a[:, [0, 2]] * [1, -1] + origin
    end = b[:, [0, 2]] * [1, -1] + origin
    types = np.array([lookup.get((tag & 255, h, u, w), lookup.get((tag & 255, h, r, s), 1))
                      for tag, h, (u, w), (r, s) in zip(a[:, 3], b[:, 1], start, end)], dtype=np.uint8)
    needs = np.flatnonzero((types >= 9) | np.isin(types, [GREYSTONE, RED, WAREHOUSE]))
    if len(needs):
        back = needs[~visible(start[needs] / UNIT, end[needs] / UNIT, streets, blocks)]
        base = types[back] % 9
        types[back] = np.where(np.isin(base, [GREYSTONE, RED, WAREHOUSE]), SIDE, base)
    # Runs of up to eight walls. Checksum rejects changed geometry, without coupling to props.
    data = bytearray()
    for m, run in groupby(types.tolist()):
        count = sum(1 for _ in run)
        while count:
            n = min(count, 8)
            data.append(m + ((n - 1) << 5))
            count -= n
    keys = a.astype(np.int64) @ [1, 31, 997, 8191] + b[:, 1]
    checksum = int(keys @ np.arange(1, len(keys) + 1)) & 0xffffffff
    return checksum, data


def block(source):
    folder = source.parent / source.name[:-10]
    city = json.loads(source.read_text())
    ox, oy = city['origin']
    inputs = finishes(city, lots - [ox, oy, 0, 0, 0, 0, 0])
    records = []
    for tile in json.loads((folder / 'map.json').read_text())['tiles']:
        x, z = int(tile['x']), int(tile['z'])
        records.append((x, z, *walls(folder / tile['file'], x, z, *inputs)))
    return records


def load_roll(path):
    global lots
    lots = np.array(json.loads(path.read_text())['lots'])


def bake(root, roll, output):
    directory, body = bytearray(), bytearray()
    sources = sorted(p for p in root.glob('*.city.json') if p.name != 'all.city.json')
    if not sources: raise ValueError('No area sources in ' + str(root))
    with ProcessPoolExecutor(3, initializer=load_roll, initargs=(roll,)) as pool:
        for source, records in zip(sources, pool.map(block, sources)):
            for x, z, checksum, data in records:
                directory.extend(struct.pack('<hhIII', x, z, checksum, len(body), len(data)))
                body.extend(data)
            print(source.name, len(directory) // 16, len(body), flush=True)
    output.write_bytes(struct.pack('<I', len(directory) // 16) + directory + body)


if __name__ == '__main__': bake(*map(Path, sys.argv[1:]))
