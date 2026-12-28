"""City of Montreal 2020 building models (R12 DWG in a zip) -> measured roofs: a height grid and the roof triangles.

Usage: survey_dwg.py AREA.json MODELS.zip OUT.npz

R12 files are flat lists of records, so they need no CAD library. Buildings are "polyface" meshes:
a header record, then corner records, then face records that point at the corners.
"""
import json, struct, sys, zipfile
import numpy as np
from import_osm import bounds, origin

STEP = 0.5  # metres per grid cell
POLYLINE, VERTEX, SEQEND = 19, 20, 17

def meshes(b):
    """Yield (layer name, corners, triangles) for every polyface mesh in one drawing."""
    assert b[:6] == b'AC1009', 'not an R12 drawing'
    get = struct.unpack_from
    at, end = get('<2I', b, 0x14); size, count, _, table = get('<HHHI', b, 0x36)
    layers = [b[table + i * size + 1:table + i * size + 33].split(b'\0')[0].decode('latin1') for i in range(count)]
    corners, faces, layer = [], [], None
    while at < end:
        kind, has, length = get('<BBH', b, at); q = at + 8
        if kind == VERTEX:
            opts, = get('<H', b, at + 6); z = 0.0
            q += (has & 1) + (has & 2)                            # colour, line type
            if has & 4: z, = get('<d', b, q); q += 8
            if has & 32: q += 1 + b[q]                            # handle
            if opts & 0x4000:                                     # a face: up to four corner numbers
                q += bool(opts & 8); f = [0] * 4
                for k in range(4):
                    if opts & 0x20 << k: f[k] = abs(get('<h', b, q)[0]); q += 2
                faces.append(f[:3])
                if f[3] not in (0, f[2]): faces.append((f[0], f[2], f[3]))
            elif b[q + 16] == 0xC0: corners.append((*get('<2d', b, q), z))
        elif kind == POLYLINE: corners, faces, layer = [], [], layers[get('<H', b, at + 4)[0]]
        elif kind == SEQEND and corners and faces:
            f = np.array(faces)
            if f.min() > 0 and f.max() <= len(corners): yield layer, np.array(corners), f - 1
        at += length

def main(area_file, zip_file, out_file):
    area = json.load(open(area_file)); x0, y0, x1, y1 = bounds(area); west, south, east, north = x0 - 60, y0 - 60, x1 + 60, y1 + 60; corner = np.array([west, south])
    zero = origin(area)
    nx, ny = int((east - west) / STEP), int((north - south) / STEP); roof = np.full((ny, nx), -np.inf, 'f4'); low = np.full((ny, nx), np.inf, 'f4'); used = 0; tris = []
    with zipfile.ZipFile(zip_file) as z:
        for name in sorted(z.namelist()):
            kept = 0
            for layer, v, f in meshes(z.read(name)):
                if not layer.startswith('CITYGML') and not layer.endswith('SURFACE'): continue
                v = v - [*zero, 0]
                if v[:, 0].max() < west or v[:, 0].min() > east or v[:, 1].max() < south or v[:, 1].min() > north or np.ptp(v, 0).max() > 700 or not 0 < v[:, 2].min() < 400: continue
                kept += 1; t = v[f]; e1, e2 = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
                tris.append(t.astype('f4')[np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) > 0.02])  # not the walls
                for t in tris[-1]:
                    a, b, c = t; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
                    x0, y0 = np.maximum(np.ceil((t[:, :2].min(0) - corner) / STEP - .5), 0).astype(int)
                    x1, y1 = np.minimum(np.floor((t[:, :2].max(0) - corner) / STEP - .5), (nx - 1, ny - 1)).astype(int) + 1
                    if x1 <= x0 or y1 <= y0: continue
                    x = (np.arange(x0, x1) + .5) * STEP + west - c[0]; y = ((np.arange(y0, y1) + .5) * STEP + south - c[1])[:, None]
                    u = ((b[1] - c[1]) * x + (c[0] - b[0]) * y) / d; w = ((c[1] - a[1]) * x + (a[0] - c[0]) * y) / d
                    inside = (u >= -1e-6) & (w >= -1e-6) & (u + w <= 1 + 1e-6); h = u * a[2] + w * b[2] + (1 - u - w) * c[2]
                    r, l = roof[y0:y1, x0:x1], low[y0:y1, x0:x1]
                    r[inside] = np.maximum(r, h)[inside]; l[inside] = np.minimum(l, h)[inside]
            used += kept
            if kept: print(name, kept, 'meshes', flush=True)
    # Keep only the triangles you would see from above.
    tris = np.concatenate(tris); mid = tris.mean(1); cell = np.clip(((mid[:, :2] - corner) / STEP).astype(int), 0, (nx - 1, ny - 1))
    tris = tris[mid[:, 2] > roof[cell[:, 1], cell[:, 0]] - 1]
    np.savez_compressed(out_file, tris=tris.astype('f4'), roof=roof.astype('f4'), low=low.astype('f4'), step=STEP, corner=corner, origin=zero)
    print(f'{used} meshes, {len(tris)} roof triangles, {np.isfinite(roof).mean():.0%} of the area is under a roof')

if __name__ == '__main__': main(*sys.argv[1:4])
