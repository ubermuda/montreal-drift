"""Run from repo root with the Overpass response to fuel.ql. Requires pyproj and Shapely 2."""
import gzip
import json
import math
import struct
import sys
from functools import cache
from urllib.request import urlopen
from pathlib import Path

from pyproj import Transformer
from shapely import LineString, Point, Polygon, STRtree
from shapely.affinity import rotate

project = Transformer.from_crs(4326, 2950, always_xy=True)


def point(node):
    x, y = project.transform(node['lon'], node['lat'])
    return round(x-299232, 2), round(5040149-y, 2)


def shape(item):
    if item['type'] == 'node':
        return Point(point(item))
    pts = [point(n) for n in item.get('geometry', []) if n]
    if len(pts) < 2:
        return Point()
    if len(pts) > 3 and pts[0] == pts[-1]:
        return Polygon(pts).buffer(0)
    return LineString(pts)


raw = json.loads(Path(sys.argv[1]).read_text())
if raw.get('remark'):
    raise ValueError(raw['remark'])
items = {e['type']+':'+str(e['id']): e for e in raw['elements']}
tags = {k: e.get('tags', {}) for k, e in items.items()}
geo = {k: shape(e) for k, e in items.items()}
tiles = {(t['x'],t['z']): t for t in json.loads(Path('public/city/map.json').read_text())['tiles']}
records = json.load(gzip.open('src/city/store-inventory.bin'))['rows']
businesses = {key: r for r in records for key in [r[0]] + r[9]}
roofs = {k:g for k,g in geo.items() if tags[k].get('building') == 'roof' and g.geom_type == 'Polygon'
         and 45 < g.area < 1400 and not g.interiors}
signs = {k:g for k,g in geo.items() if tags[k].get('advertising') == 'totem' and tags[k].get('brand') and g.geom_type == 'Point'}
pumps = {k:g for k,g in geo.items() if tags[k].get('man_made') == 'fuel_pump' and g.geom_type == 'Point'}
lanes = [k for k,t in tags.items() if t.get('highway') == 'service']
roads = STRtree([geo[k] for k in lanes])
buildings = STRtree([g for k,g in geo.items() if tags[k].get('building') not in (None,'no','roof') and g.area])
styles = {
    'Esso':'essoufflé', 'Petro-Canada':'pétro canard', 'Shell':'chiale', 'Ultramar':'ultra mare',
    'Couche-Tard':'coule tard', 'Costco Gasoline':'coûte gros', 'Costco':'coûte gros',
    'Canadian Tire':'pneu canadien', 'Mobil':'mou bile', 'Harnois':'harnaque', 'Sonic':'son hic',
}


def tile(p):
    return tiles.get((math.floor(p.x/250)*250+125, math.floor(p.y/250)*250+125))


def layout(roof):
    # Orient the pump row parallel to the dominant mapped drive-through.
    # When no lanes cross a canopy, a single central island is an estimate.
    nearby = [lanes[i] for i in roads.query(roof.buffer(3))]
    cross = {k:geo[k].intersection(roof) for k in nearby}
    cross = {k:s for k,s in cross.items() if s.geom_type == 'LineString' and s.length > 3}
    box = list(roof.minimum_rotated_rectangle.exterior.coords)
    longest = max((LineString([a,b]) for a,b in zip(box,box[1:])),key=lambda s:s.length)
    axis = max(cross.values(),key=lambda s:s.length,default=longest)
    (x,z), (u,v) = axis.coords[0], axis.coords[-1]
    angle = math.atan2(v-z,u-x)
    centre = roof.centroid
    def local(g):
        return rotate(g,-angle,origin=centre,use_radians=True)
    def world(x,z):
        return rotate(Point(x,z),angle,origin=centre,use_radians=True)

    mapped = [(p,k) for k,p in pumps.items() if roof.contains(p)]
    if mapped:
        return angle, mapped, sorted(cross)
    a,b,c,d = local(roof).bounds
    offsets = sorted(local(s.centroid).y for s in cross.values())
    rows = [(l+r)/2 for l,r in zip(offsets,offsets[1:]) if 4.8 < r-l < 12]
    if not offsets and d-b > 10 and c-a > 17:
        rows = [(b+d)/2]
    if not rows:
        rows = [(b+d)/2,b+2.7,d-2.7]
    islands = []
    for z in rows:
        if any(abs(local(q).y-z) < 4.8 for q,_ in islands):
            continue
        for x in ([(a+c)/2] if c-a < 16 else [a+(c-a)*.27, a+(c-a)*.73]):
            p = world(x,z)
            line = LineString([world(x-1.6,z),world(x+1.6,z)])
            if not roof.contains(line.buffer(.65)) or any(geo[k].distance(line)<2.18 for k in nearby):
                continue
            islands.append((p,None))
    return angle, islands, sorted(cross)


def coords(p):
    return [round(p.x,2),round(p.y,2)]


sites, seen = {}, set()
for key, t in tags.items():
    if t.get('amenity')!='fuel' or key not in businesses or geo[key].is_empty or not tile(geo[key].centroid):
        continue
    fuel = geo[key]
    site = sites[key] = {}
    matches = [k for k,g in roofs.items() if fuel.distance(g)<2 and k not in seen]
    if len(matches)!=1:
        continue
    rid = matches[0]
    roof = roofs[rid].simplify(.12)
    if len(buildings.query(roof.buffer(-.5),predicate='intersects')):
        continue
    angle, islands, streets = layout(roof)
    if not islands:
        continue
    seen.add(rid)
    brand = t.get('brand') or t.get('name')
    site.update(roof=rid, outline=list(roof.exterior.coords)[:-1], angle=round(angle,6),
                label=styles.get(brand,'gaz donc'), drives=streets,
                islands=[[*coords(p), k] for p,k in islands])
    for k,p in signs.items():
        if tags[k]['brand']==brand and p.distance(roof)<34 and k not in seen and not len(buildings.query(p.buffer(1.3),predicate='intersects')):
            site['sign']=[*coords(p),k]
            seen.add(k)
            break

@cache
def obstacles(x,z):
    info = tiles[(x,z)]
    file = Path('public/city')/info['file']
    if not file.exists():
        folder = Path(sys.argv[2]).resolve()
        if folder.is_relative_to(Path.cwd()):
            raise ValueError('Keep the outer tile cache outside the repository')
        folder.mkdir(exist_ok=True,parents=True)
        file = folder/file.name
        if not file.exists() and '--fetch' in sys.argv:
            with urlopen('https://montreal-drift.pages.dev/city/'+info['file'],timeout=30) as response:
                content = response.read()
                if content[:4] != b'CTY1':
                    raise ValueError(info['file'])
                file.write_bytes(content)
    raw = file.read_bytes()
    magic,nv,ni,w,np,nr,nc,_ = struct.unpack_from('<4s7I',raw)
    assert magic == b'CTY1'
    start = 32+8*nv+((w*ni+3)//4)*4
    result = []
    for type_id,_,_,_,u,v in struct.iter_unpack('<4Bhh',raw[start:start+8*np]):
        if type_id in (3,4,5,7):
            result.append(Point(x+u/64,z+v/64).buffer(.35))
    start += 8*np
    cursor = start+((2*nr+3)//4)*4
    for n in struct.unpack_from('<'+'H'*nr,raw,start):
        result.append(Polygon([(x+u/64,z+v/64) for u,v in struct.iter_unpack('<hh',raw[cursor:cursor+4*n])]).buffer(0))
        cursor += 4*n
    return STRtree(result)


def clear(site):
    footprint = Polygon(site['outline'])
    sign = site.get('sign')
    affected = {tuple(tile(Point(p[:2]))[k] for k in ['x','z']) for p in site['outline'] + site['islands'] + ([sign] if sign else [])}
    for cx,cz in affected:
        tree = obstacles(cx,cz)
        if len(tree.query(footprint.buffer(-.05),predicate='intersects')):
            return False
        if sign and len(tree.query(Point(sign[:2]).buffer(1.3),predicate='intersects')):
            site.pop('sign',None)
    return True


for key,site in sites.items():
    if site and not clear(site):
        print('blocked',key)
        sites[key] = {}

print(len(sites),'records',len([s for s in sites.values() if s]),'roofs')
out = dict(snapshot=raw['osm3s']['timestamp_osm_base'],sites=sites)
Path('src/city/fuel.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',',':'))+'\n')
