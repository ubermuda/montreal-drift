"""Run from the repo root with the three pinned GeoJSON files in docs/cycle-network.md."""
import hashlib
import json
import statistics
import sys
from pathlib import Path

import shapely as geo
from pyproj import Transformer


def features(path, digest):
    raw = Path(path).read_bytes()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f'{path}: new edition, review schema, rights and statuses before updating hashes')
    return json.loads(raw)['features']


area = json.loads(Path('tools/map/areas/central.json').read_text())
project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
ox, oy = map(round, project(*area['centre'][::-1]))


def project_line(coords):
    return geo.LineString([(x - ox, oy - y) for x, y in zip(*project(*zip(*coords)))])


def lines(feature):
    geometry = feature['geometry']
    coords = geometry['coordinates']
    if geometry['type'] == 'LineString':
        yield project_line(coords)
    elif geometry['type'] == 'MultiLineString':
        # Preserve order and never bridge gaps between parts.
        for part in coords:
            yield project_line(part)
    else:
        raise ValueError(geometry['type'])


def alignment(line, street):
    if street is None:
        return None, None, None
    # Relative to the cycling line's digitization, not necessarily travel.
    samples = []
    for fraction in (0.25, 0.5, 0.75):
        s = line.length * fraction
        a, b = line.interpolate(max(0, s-1)), line.interpolate(s+1)
        p = line.interpolate(s)
        q = street.interpolate(street.project(p))
        cross = (b.x-a.x)*(p.y-q.y) - (b.y-a.y)*(p.x-q.x)
        samples.append((p.distance(q), cross))
    offset = round(statistics.median(d for d, _ in samples), 1)
    side = None
    if all(1 < d < 15 for d, _ in samples):
        if all(c > 0 for _, c in samples):
            side = 'right'
        if all(c < 0 for _, c in samples):
            side = 'left'
    # Orientation of the road reference relative to the stored point order.
    start, end = (street.project(line.interpolate(f, normalized=True)) for f in (0.25, 0.75))
    orientation = None if abs(end-start) < line.length * 0.25 else (1 if end > start else -1)
    return side, offset, orientation


def generate(mtl, base, south):
    city = json.loads(Path('public/city/map.json').read_text())
    h = city['tileSize'] / 2
    bounds = geo.coverage_union_all([geo.box(t['x']-h, t['z']-h, t['x']+h, t['z']+h) for t in city['tiles']])
    geo.prepare(bounds)
    roads = {r['properties']['ID_TRC']: r for r in base}
    labels, rows = {}, []
    for local, network in [(True, mtl), (False, south)]:
        for f in network:
            a = f['properties']
            if local:
                if a['AVANCEMENT_CODE'] != 'E':
                    continue
                key = str(a['ID_CYCL'])
                trc = int(a['ID_TRC'] or 0) or None
                road = roads.get(trc)
                street = next(lines(road)) if road else None
                name = (road['properties']['ODONYME'] or '').strip() if road else ''
                for field in ('TYPE_VOIE', 'TYPE_VOIE2', 'SEPARATEUR', 'REV_AVANCEMENT'):
                    code = a[field+'_CODE']
                    if code is not None:
                        labels.setdefault(field, {})[code] = a[field+'_DESC']
                attrs = [name, trc, a['NOM_ARR_VILLE_DESC'], a['TYPE_VOIE_CODE'], a['TYPE_VOIE2_CODE'],
                         a['NBR_VOIE'], a['SEPARATEUR_CODE'], a['REV_AVANCEMENT_CODE'],
                         a['SAISONS4'], a['PROTEGE_4S'], a['ROUTE_VERTE'], a['SAS_VELO'],
                         a['COMPTEUR_CYLISTE'], a['AFFICHEUR_DYNAMIQUE'], a['LONGUEUR'],
                         road['properties']['SENS_CIR'] if road else None,
                         a['NOM_ARR_VILLE_CODE'], a['VILLE_MTL'], a['AVANCEMENT_CODE']]
            else:
                key = 'lg-' + hashlib.sha256(json.dumps(f['geometry'], sort_keys=True).encode()).hexdigest()[:16]
                street = None
                attrs = ['', None, 'Longueuil', a['TYPE'], a['SENS']]
            parts = []
            for line in lines(f):
                if bounds.covers(line):
                    parts.append(line)
                elif bounds.intersects(line):
                    parts.extend(p for p in geo.get_parts(line.intersection(bounds)) if p.geom_type == 'LineString')
            for i, part in enumerate(parts):
                # Decimetres, delta-coded within a part. Preserve vertex order.
                xy = []
                x = z = 0
                for u, v in part.coords:
                    xx, zz = round(u*10), round(v*10)
                    if not xy or (x, z) != (xx, zz):
                        xy.extend([xx-x, zz-z])
                    x, z = xx, zz
                if len(xy) >= 4:
                    rows.append([key, i, attrs, *alignment(part, street), xy])
    rows.sort(key=lambda r: (r[0], r[1]))
    assert len({(r[0], r[1]) for r in rows}) == len(rows)
    return {'labels': labels, 'rows': rows}


if __name__ == '__main__':
    mtl = features(sys.argv[1], '1f4d5397a48fd7260605be5b56c3205ec52bf8d70559da039f11f32f92877390')
    base = features(sys.argv[2], '7d058c7ed1c5617c65a79c6d76fa858e19f3c8c3573d4e0099d7183f30b52734')
    south = features(sys.argv[3], '26fa9cae5584730ac35a9b8f0596e79fe28d49324eba142a731a17a130232652')
    print(json.dumps(generate(mtl, base, south), separators=(',', ':'), ensure_ascii=False, sort_keys=True))
