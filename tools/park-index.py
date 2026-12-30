"""Build the offline Compendium park index. See docs/landmarks/parks.md."""
import csv
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import Point, Polygon

root = Path(__file__).resolve().parents[1]
area = json.loads((root / 'tools/map/areas/central.json').read_text())
project = Transformer.from_crs(4326, area['epsg'], always_xy=True)
east, north = map(round, project.transform(*area['centre'][::-1]))


def fold(value):
    return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFD', value.lower().replace('œ', 'oe')))


def key(name):
    return re.sub(r'^(grandparc|parcnature|parcecole|parc|miniparc)', '', fold(name))


def build(table, layers):
    polygons = defaultdict(list)
    for layer in layers:
        data = json.loads(Path(layer).read_text())
        assert data['spatialReference']['latestWkid'] == area['epsg']
        for feature in data['features']:
            a = feature['attributes']
            rings = feature['geometry']['rings']
            # ArcGIS exterior rings are clockwise. A feature can have
            # multiple exteriors. Attach interior rings to their own shell.
            shells = [Polygon(ring) for ring in rings]
            for shell in shells:
                if shell.exterior.is_ccw:
                    continue
                holes = [p.exterior for p in shells if p.exterior.is_ccw and shell.contains(p)]
                polygon = Polygon(shell.exterior, holes)
                if not polygon.is_valid:
                    continue
                polygons[a['num_index'], a['specifique_nom']].append(polygon)

    leads = defaultdict(list)
    with (root / 'docs/landmarks/outdoors.tsv').open() as source:
        for row in csv.reader(source, delimiter='\t'):
            if row[2] in ('Parc', 'Place publique'):
                leads[key(row[1])].append(row)

    groups = defaultdict(list)
    result = json.loads(Path(table).read_text())['result']
    assert len(result['records']) == result['total']
    for r in result['records']:
        if r['TYPO1'] not in ("Parc d'arrondissement", 'Grand parc'):
            continue
        if r['NUM_INDEX'] and r['Nom'] and (r['TYPO2'] or '').startswith('Parc'):
            groups[r['NUM_INDEX']].append(r)
    # Reviewed name variants at the same site, including larger parks
    # managed centrally where the table has no borough for an address join.
    reviewed = {
        '0225-000': 'L2223', '0391-000': 'L2232', '0950-000': 'L3153',
        '9541-000': 'L51', '9543-000': 'L1430', '1131-000': 'L1703',
        '0956-000': 'L1521', '0023-000': 'L44', '0114-002': 'L1030',
        '0147-000': 'L247', '0149-000': 'L235', '0196-000': 'L1698',
        '0260-002': 'L909', '0277-000': 'L971', '0285-000': 'L895',
        '0340-000': 'L670', '0586-000': 'L3143', '0692-000': 'L1551',
        '0713-000': 'L1546', '0714-000': 'L1531', '0917-000': 'L898',
        '0923-000': 'L1522', '0995-000': 'L3370', '1045-000': 'L6',
        '1150-000': 'L3234', '1152-000': 'L1572', '1156-000': 'L3365',
        '1186-000': 'L1671', '1262-000': 'L3367', '1282-000': 'L3422',
        '2003-000': 'L171', '2423-000': 'L498', '2446-000': 'L566',
        '2573-002': 'L1224', '2573-003': 'L1225', '2662-000': 'L1362',
        '2800-000': 'L1831', '2811-000': 'L1843', '2813-000': 'L1845',
        '2814-000': 'L1846', '2819-000': 'L1856', '2899-000': 'L2029',
        '2919-000': 'L2064', '2921-000': 'L2066', '2922-000': 'L2070',
    }
    rows = []
    for number, parts in sorted(groups.items()):
        r = max(parts, key=lambda p: float(p['SUPERFICIE']))
        name = ' '.join(filter(None, (r['Type'], r['Lien'], r['Nom']))).replace("' ", "'")
        district = r['GESTION']
        if district in ('Commission scolaire', 'Autre') or district.startswith('Service des'):
            district = ''
        shapes = polygons[number, r['Nom']]
        x = z = None
        if shapes:
            point = max(shapes, key=lambda p: p.area).representative_point()
            x, z = round(point.x - east), round(north - point.y)
        candidates = []
        for lead in leads[key(name)]:
            coords = re.fullmatch(r'x (-?\d+), z (-?\d+)', lead[3])
            if coords and shapes:
                pos = Point(east + int(coords[1]), north - int(coords[2]))
                if min(p.distance(pos) for p in shapes) < 100:
                    candidates.append(lead[8])
            elif district and fold(lead[4]) == fold(district):
                candidates.append(lead[8])
        if number in reviewed:
            candidates = [reviewed[number]]
        rows.append([number, name, district, x, z, r['TYPO2'], candidates[0] if len(candidates) == 1 else None])
    return rows


if __name__ == '__main__':
    entries = build(sys.argv[1], sys.argv[2:])
    out = root / 'src/city/park-index.json'
    out.write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in entries) + '\n]\n')
