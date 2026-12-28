"""Give the buildings of a plain city description their measured heights and stepped roofs.

Usage: apply_survey.py CITY.json SURVEY.npz|- [LASER.npz]   (updates CITY.json in place; - where the city has no models)

Buildings the city's models leave out get the middle height of the laser scan inside their outline, as one flat block.

Footprints stay as they are, because they fit the streets. Each building becomes a stack of flat blocks.
The mapped shape is kept where it fits the survey just as well, and where the building is newer than the survey.
"""
import json, sys
from collections import defaultdict
import numpy as np
import shapely
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

# The city's models start below the street so that none of them floats on a slope. Compared with
# Natural Resources Canada's 2023 laser terrain around 188 buildings, the middle value is 3.4 m.
SUNK = 3.4
CLEAR = 5.5  # headroom where a street runs under a building (m)
STEP_UP, SMALL = 2.5, 25  # smallest roof step (m) and smallest block (m2) worth drawing

def rings(p): return [[[round(x, 3), round(y, 3)] for x, y in r.coords[:-1]] for r in (p.exterior, *p.interiors)]
def pieces(g): return [p for p in ([g] if g.geom_type == 'Polygon' else getattr(g, 'geoms', [])) if p.geom_type == 'Polygon']

def levels(z, area):
    """The few heights that describe a roof, biggest first: [height, ...]."""
    found, left = [], np.ones(len(z), bool)
    while left.any() and area[left].sum() > max(SMALL, 0.03 * area.sum()):
        order = np.argsort(z[left]); zs, a = z[left][order], np.concatenate([[0], np.cumsum(area[left][order])])
        end = np.searchsorted(zs, zs + 3, 'right'); k = np.argmax(a[end] - a[:-1]); level = float(np.median(zs[k:end[k]]))
        if all(abs(level - f) >= STEP_UP for f in found): found.append(level)
        left &= (z < zs[k]) | (z > zs[k] + 3)
    return found

def scan(file, city):
    """measure(shape) -> height above the street of whatever the laser saw inside it, or None."""
    s = np.load(file); assert city['origin'] == s['origin'].tolist(), 'the scan was made for another area'
    ground, top = s['ground'], s['top']; west, south = s['corner']
    def measure(shape):
        core = shape.buffer(-1); shape = core if core.area > 6 else shape; x0, y0, x1, y1 = shape.bounds
        c0, r0 = max(0, int(x0 - west)), max(0, int(y0 - south)); c1, r1 = int(x1 - west) + 2, int(y1 - south) + 2
        g, t = ground[r0:r1, c0:c1], top[r0:r1, c0:c1]
        if not g.size: return None
        X, Y = np.meshgrid(np.arange(g.shape[1]) + c0 + west + .5, np.arange(g.shape[0]) + r0 + south + .5)
        m = shapely.contains_xy(shape, X, Y) & np.isfinite(t) & np.isfinite(g)
        return float(np.median(t[m]) - np.median(g[m])) if m.sum() > 3 else None
    return measure

def fit_streets(city):
    """Open a passage where a street runs under a building, and narrow streets (guessed widths) to the real gap between walls."""
    streets = [s for s in city['streets'] if s['kind'] != 'service']; lines = [LineString(s['line']) for s in streets]; tree = shapely.STRtree(lines)
    out, opened = [], 0
    for b in city['buildings']:
        g = Polygon(b['rings'][0], b['rings'][1:]).buffer(0)
        under = [i for i in tree.query(g, 'intersects') if g.intersection(lines[i]).length > 3] if b['base'] < CLEAR else []
        if not under: out.append(b); continue
        opened += 1; way = unary_union([lines[i].buffer(streets[i]['width'] / 2 + 1, cap_style='flat') for i in under])
        for part, base in ((g.difference(way), b['base']), (g.intersection(way), CLEAR)):
            for p in pieces(part):
                if p.area > 8 and b['top'] > base + 2: out.append({**b, 'base': base, 'rings': rings(p)})
    city['buildings'] = out
    walls = [Polygon(b['rings'][0]) for b in out if b['base'] < 2.5]; near = shapely.STRtree(walls); narrowed = 0
    for s, l in zip(streets, lines):
        if s['kind'] == 'raceway': continue
        i = near.query_nearest(l, max_distance=s['width'] / 2 + 0.7)
        if len(i):
            fit = max(5.5, 2 * (l.distance(walls[i[0]]) - 0.7))
            if fit < s['width']: s['width'] = round(fit, 1); narrowed += 1
    print(f'{opened} buildings opened over a street, {narrowed} street pieces narrowed to fit between walls')

def main(city_file, survey_file, laser_file=None):
    city = json.load(open(city_file)); s = np.load(survey_file) if survey_file != '-' else \
        {'origin': np.array(city['origin']), 'roof': np.full((1, 1), np.nan), 'low': np.zeros((1, 1)), 'step': 1, 'corner': np.array([-1e9, -1e9]), 'tris': np.zeros((0, 3, 3))}
    assert city['origin'] == s['origin'].tolist(), 'the survey was made for another area'
    roof, low, step, corner = s['roof'], s['low'], float(s['step']), s['corner']
    laser = scan(laser_file, city) if laser_file else lambda shape: None
    tris = s['tris'].astype(float); mid = tris.mean(1); shapes = shapely.polygons(tris[:, :, :2]); tree = shapely.STRtree(shapes)
    ax = (np.arange(roof.shape[1]) + .5) * step + corner[0]; ay = (np.arange(roof.shape[0]) + .5) * step + corner[1]
    groups = defaultdict(list)
    for b in city['buildings']: groups[b['id']].append((b, Polygon(b['rings'][0], b['rings'][1:]).buffer(0)))
    out, count, errors = [], defaultdict(int), []
    base = lambda members: unary_union([g for b, g in members if b['base'] < 2.5]).buffer(0.2, join_style='mitre').buffer(-0.2, join_style='mitre')
    # Some mapped buildings sit inside the outline of another. The smaller one is drawn; the larger gets a hole there.
    done, index = {}, defaultdict(list)  # footprints already drawn, by 50 m square
    squares = lambda g: [(i, j) for i in range(int(g.bounds[0] // 50), int(g.bounds[2] // 50) + 1) for j in range(int(g.bounds[1] // 50), int(g.bounds[3] // 50) + 1)]
    for foot, members in sorted(((base(m), m) for m in groups.values()), key=lambda f: f[0].area):
        keep = lambda why: (out.extend(b for b, _ in members), count.__setitem__(why, count[why] + 1))
        if foot.area < 12: keep('left alone: bridge or tiny'); continue
        where = squares(foot); taken = [done[k] for k in {k for q in where for k in index[q]} if done[k].intersects(foot) and done[k].intersection(foot).area > 2]
        for q in where: index[q].append(len(done))
        done[len(done)] = foot
        if taken:
            foot = unary_union([p for p in pieces(foot.difference(unary_union(taken)).buffer(-0.5, join_style='mitre').buffer(0.5, join_style='mitre')) if p.area > SMALL])
            if foot.is_empty: count['dropped: drawn by another'] += 1; continue
        x0, y0, x1, y1 = foot.bounds; ix = np.where((ax > x0) & (ax < x1))[0]; iy = np.where((ay > y0) & (ay < y1))[0]
        X, Y = np.meshgrid(ax[ix], ay[iy]); inside = shapely.contains_xy(foot, X, Y)
        z = roof[np.ix_(iy, ix)]; seen = inside & np.isfinite(z)
        if not inside.any() or seen.sum() < 0.6 * inside.sum():
            top = laser(foot); mapped = [b['top'] for b, _ in members if not b['guess']]
            if top is None or top < 2.2: keep('left alone: not measured at all'); continue
            if mapped and max(mapped) > 1.6 * top and max(mapped) - top > 15: keep('left alone: newer than the scan'); continue
            if len(members) > 2 and mapped: keep('left alone: mapped in detail'); continue
            count['measured by laser'] += 1; like = max(members, key=lambda m: m[1].area)[0]
            for p in pieces(foot.simplify(0.25)):
                if p.area > 8: out.append({**like, 'guess': False, 'base': 0, 'top': round(top, 2), 'rings': rings(p)})
            continue
        ground = np.percentile(low[np.ix_(iy, ix)][seen], 2) + SUNK; z = z - ground
        def height(volumes):
            h = np.zeros(X.shape)
            for top, g in volumes: h[shapely.contains_xy(g, X, Y)] = np.maximum(h[shapely.contains_xy(g, X, Y)], top)
            return h
        off = lambda volumes: float(np.abs(height(volumes) - z)[seen].mean())
        mapped = [(b['top'], g) for b, g in members]; before = off(mapped)
        real = [b['top'] for b, _ in members if not b['guess']]
        if real and max(real) - np.percentile(z[seen], 95) > 25: keep('left alone: newer than the survey'); print('  newer:', members[0][0]['name'], max(b['top'] for b, _ in members), 'm, survey', round(float(np.median(z[seen]))), foot.centroid.coords[0]); continue
        hit = tree.query(foot, 'intersects'); hit = hit[shapely.contains_xy(foot, mid[hit, 0], mid[hit, 1])]
        found = sorted(h for h in levels(z[seen], np.full(seen.sum(), step ** 2)) if h > 2.5)
        if not found: keep('left alone: no roof found'); continue
        nearest = np.argmin(np.abs(mid[hit, 2][:, None] - ground - np.array(found)), axis=1) if len(hit) else np.zeros(0, int)
        stack, under = [(found[0], foot)], 0.0; blocks = [(0.0, found[0], foot)]
        for k in range(1, len(found)):
            g = shapely.union_all(shapes[hit[nearest >= k]]) if (nearest >= k).any() else Polygon()
            g = g.buffer(0.5, join_style='mitre').buffer(-1.5, join_style='mitre').buffer(1, join_style='mitre')  # closes gaps, drops slivers
            g = unary_union([p for p in pieces(g.intersection(blocks[-1][2]).simplify(0.5)) if p.area > SMALL])
            if g.is_empty: continue
            if g.area > 0.93 * blocks[-1][2].area:  # the same outline: one taller block
                blocks[-1] = (blocks[-1][0], found[k], blocks[-1][2])
            else: blocks.append((blocks[-1][1], found[k], g))
        after = off([(t, g) for _, t, g in blocks])
        if before <= after + 0.7 and not taken: keep('mapped shape already fits'); errors.append((seen.sum(), before, before)); continue
        errors.append((seen.sum(), before, after)); count['measured'] += 1; like = max(members, key=lambda m: m[1].area)[0]
        # Pieces that hang over open ground, such as skywalks, are not part of the footprint: keep them.
        out.extend(b for b, g in members if b['base'] >= 2.5 and g.difference(foot).area > 0.5 * g.area)
        for base, top, g in blocks:
            for p in pieces(g.simplify(0.25)):
                if p.area < 8: continue
                out.append({**like, 'guess': False, 'base': round(base, 2), 'top': round(top, 2),
                            'rings': rings(p)})
    city['buildings'] = out; fit_streets(city)
    city['attribution'] += ' · Building heights: Ville de Montréal (CC BY 4.0)' + (', Natural Resources Canada' if laser_file else '')
    json.dump(city, open(city_file, 'w'), ensure_ascii=False)
    print(f'{len(groups)} buildings: {dict(count)}; {len(out)} blocks, {sum(b["guess"] for b in out)} still with a guessed height')
    if errors: n, before, after = np.array(errors).T; print(f'average height error over all roofs: {np.average(before, weights=n):.1f} m before, {np.average(after, weights=n):.1f} m after')

if __name__ == '__main__': main(*sys.argv[1:4])
