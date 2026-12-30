"""Match explicit business entrances to actual vertical faces of existing CTY1 tiles."""
import json
import math
import struct
import sys
from pathlib import Path

import numpy as np
import shapely as sh
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]


def entrances(elements):
    nodes = {e['id']:e for e in elements if e['type'] == 'node' and
             e['tags'].get('entrance') in ('shop', 'main', 'yes')}
    for e in elements:
        tags = e['tags']
        if not (tags.get('shop') or tags.get('amenity')) or not tags.get('name'):
            continue
        if tags.get('shop') in ('vacant','mall') or tags.get('access') in ('private','no'):
            continue
        if e['type'] == 'node' and e['id'] in nodes:
            yield e, e
        if e['type'] == 'way' and tags.get('building'):
            doors = [nodes[n] for n in set(e['nodes']) & nodes.keys() if nodes[n]['tags']['entrance'] in ('main','shop')]
            if len(doors) == 1:
                yield e, doors[0]


def walls(file, x, z):
    raw = file.read_bytes()
    magic, nv, ni, wide = struct.unpack_from('<4sIII', raw)
    assert magic == b'CTY1'
    v = np.frombuffer(raw, '<i2', 4 * nv, 32).reshape(-1,4)
    i, j, k = np.frombuffer(raw, f'<u{wide}', ni, 32 + nv * 8).reshape(-1,3).T
    mask = (v[k,3] >= 4096) & (v[k,1] == 0) & (v[i,1] == 0) & (v[j,1] > 4 * 64)
    for a, b in zip(v[k[mask]], v[j[mask]]):
        start = (x + a[0]/64, z + a[2]/64)
        end = (x + b[0]/64, z + b[2]/64)
        yield sh.LineString([start,end]), b[1]/64


def main(source, cache, output):
    osm = json.loads(source.read_text())
    area = json.loads((ROOT/'tools/map/areas/central.json').read_text())
    project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
    ox, oy = map(round, project(*area['centre'][::-1]))
    manifest = json.loads((ROOT/'public/city/map.json').read_text())
    tiles = {p.name:p for p in cache.glob('*/*.tile')}
    candidates = []
    for business, door in entrances(osm['elements']):
        x,y = project(door['lon'],door['lat'])
        candidates.append((sh.Point(x-ox, oy-y), business, door))
    tree = sh.STRtree([p for p,_,_ in candidates])
    hits = [[] for _ in candidates]
    for t in manifest['tiles']:
        x,z = t['x'],t['z']
        near = tree.query(sh.box(x-420,z-420,x+420,z+420))
        if not len(near): continue
        lines = list(walls(tiles[Path(t['file']).name], x,z))
        if not lines: continue
        indices, ids = tree.query([l for l,_ in lines], predicate='dwithin', distance=0.25)
        for i,j in zip(indices,ids):
            hits[j].append(lines[i])
    found = {}
    for (p,business,door), matches in zip(candidates,hits):
        if len(matches) != 1: continue
        line,top = matches[0]
        d = line.project(p)
        width = min(5, 2 * min(d, line.length - d) - 0.4)
        if width < 2: continue
        a,b = line.coords
        turn = math.atan2(a[0]-b[0], a[1]-b[1]) % math.tau
        at = line.interpolate(d)
        key = f"store:osm:{business['type']}:{business['id']}"
        face = dict(x=round(at.x,3),z=round(at.y,3),turn=round(turn,6),width=round(width,2),top=round(top,2))
        found[key] = dict(name=business['tags']['name'], faces=[face], widthEstimated=True,
            evidence='Named business at entrance' if business == door else 'Single mapped main or shop entrance on named business way',
            distance=round(p.distance(at),3), snapshot=osm['osm3s']['timestamp_osm_base'],
            sources=list(dict.fromkeys(f"https://www.openstreetmap.org/{e['type']}/{e['id']}" for e in [business,door])))
    output.write_text(json.dumps(found,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    print(len(found),'frontages')


if __name__ == '__main__': main(*map(Path,sys.argv[1:]))
