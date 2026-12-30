"""Extract Montréal church buildings and named Christian places of worship. See docs/churches.md."""
import json
import sys
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely import from_wkb, union_all
from shapely.geometry import Point
from shapely.ops import transform

root = Path(__file__).resolve().parents[1]
area = json.loads((root / 'tools/map/areas/central.json').read_text())
project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
ox, oy = map(round, project(*area['centre'][::-1]))
land = json.loads((root / 'tools/map/areas/montreal.json').read_text())['land']
fac = osmium.geom.WKBFactory()
types = {'church', 'chapel', 'cathedral', 'basilica'}
reader = osmium.io.Reader(sys.argv[1])
timestamp = reader.header().get('osmosis_replication_timestamp')
reader.close()
if timestamp != '2026-12-26T00:00:00Z':
    raise ValueError(f'Review source dates, exclusions, merges and evidence for new snapshot {timestamp}')
sites = {}
islands = {}
for obj in osmium.FileProcessor(sys.argv[1]).with_areas().with_filter(osmium.filter.EntityFilter(osmium.osm.NODE | osmium.osm.AREA)):
    node = obj.is_node()
    tags = obj.tags
    building = tags.get('building')
    worship = tags.get('amenity') == 'place_of_worship'
    if not (building in types or worship or tags.get('place') == 'island' or tags.get('disused:building') in types):
        continue
    ident = 'node/'+str(obj.id) if node else ('way/' if obj.from_way() else 'relation/')+str(obj.orig_id())
    geom = Point(obj.location.lon, obj.location.lat) if node else from_wkb(fac.create_multipolygon(obj))
    if ident in land:
        islands[ident] = geom
    elif building in types or tags.get('disused:building') in types or (worship and tags.get('religion') == 'christian'):
        sites[ident] = (dict(tags),geom)
assert len(islands)==len(land), list(islands)
outline = union_all(list(islands.values()))
rows = []
for ident, (tags, geom) in sites.items():
    if not outline.covers(geom.centroid):
        continue
    shape = transform(project,geom)
    x,y = shape.centroid.coords[0]
    rows.append(dict(id=ident, x=round(x-ox,1),z=round(oy-y,1),tags=tags))
print(len(rows))
Path('data/sites.json').write_text(json.dumps(rows,ensure_ascii=False))
