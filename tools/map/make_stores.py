"""Named stores -> public/city/stores.json: which wall each one stands on. What a store looks like is in src/city/brands.js.

Usage: make_stores.py CITY.json STORES.json OUT.json

A store is a brand and a point inside its building (OpenStreetMap's shop position, [lat, lon]). For each street it faces, this walks from
that point towards the street and takes the wall it comes out of. `width` is how much of the wall it fills; it is moved and
cut to fit. `end` pushes it to the "left" or "right" end of the wall, seen from the street, for a store on a corner; its upright sign then hangs at that end.
"""
import json, math, sys
from pyproj import Transformer
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points

def ground(city):
    return [(b, Polygon(b['rings'][0])) for b in city['buildings'] if b['base'] < 2]

def wall(foot, p, street):
    """The side of the outline crossed last on the shortest way from p to the street: its two ends, left one first as seen from outside."""
    q = nearest_points(street, p)[0]; ring = list(foot.exterior.coords); way = LineString([p, q]); hits = []
    for a, b in zip(ring, ring[1:]):
        x = way.intersection(LineString([a, b]))
        if not x.is_empty and x.geom_type == 'Point': hits.append((p.distance(x), a, b))
    assert hits, 'its building does not stand between it and the street'
    _, a, b = max(hits)
    # Left, seen from the street, is on the right hand of someone walking out.
    out = (q.x - p.x, q.y - p.y); return (a, b) if (b[0] - a[0]) * -out[1] + (b[1] - a[1]) * out[0] > 0 else (b, a)

def main(source, stores, target):
    city = json.load(open(source)); buildings = ground(city); project = Transformer.from_crs(4326, city['area']['epsg'], always_xy=True).transform; out = []
    for s in json.load(open(stores)):
        x, y = project(s['at'][1], s['at'][0]); p = Point(x - city['origin'][0], y - city['origin'][1])
        found = [(b, g) for b, g in buildings if g.contains(p)]
        assert found, f'{s["brand"]}: no building at {s["at"]}'
        b, foot = min(found, key=lambda f: f[1].area); faces = []
        for f in s['faces']:
            lines = [LineString(r['line']) for r in city['streets'] if r['name'] == f['street']]
            assert lines, f'{s["brand"]}: no street called {f["street"]}'
            left, right = wall(foot, p, min(lines, key=p.distance)); side = LineString([left, right]); long = side.length; w = min(f['width'], long - 0.3)
            at = {'left': 0, 'right': long}.get(f.get('end'), side.project(p)); at = min(long - w / 2 - 0.15, max(w / 2 + 0.15, at)); c = side.interpolate(at)
            u = ((right[0] - left[0]) / long, (right[1] - left[1]) / long) # to the right; the way out is a quarter turn clockwise from it
            faces.append({'x': round(c.x, 2), 'z': round(-c.y, 2), 'turn': round(math.atan2(-u[0], u[1]) % math.tau, 4), 'width': round(w, 2), 'top': round(b['top'], 1), **({'end': f['end']} if 'end' in f else {})})
        out.append({'brand': s['brand'], 'faces': faces}); print(s['brand'], b['id'], faces)
    with open(target, 'w') as f: f.write('[\n' + ',\n'.join(' ' + json.dumps(o) for o in out) + '\n]\n')

if __name__ == '__main__': main(*sys.argv[1:4])
