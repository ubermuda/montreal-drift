"""uv run --with numpy --with pyproj tools/map/elevation.py N45W074.hgt.gz

Source https://s3.amazonaws.com/elevation-tiles-prod/skadi/N45/N45W074.hgt.gz
Mapzen Terrain Tiles, Canadian Digital Elevation Model, Natural Resources Canada.
Contains information licensed under the Open Government Licence – Canada.
https://open.canada.ca/en/open-government-licence-canada
"""
import gzip
import sys
from pathlib import Path

import numpy as np
from pyproj import Transformer

dem = np.frombuffer(gzip.open(sys.argv[1]).read(), '>i2').reshape(3601, 3601)
project = Transformer.from_crs(4326, 2950, always_xy=True)
east, north = project.transform(-73.57125, 45.50125)
z, x = np.mgrid[-23000:11501:25, -32500:8001:25]
lon, lat = project.transform(east + x, north - z, direction='INVERSE')
u, v = (lon + 74) * 3600, (46 - lat) * 3600
i, j = u.astype(int), v.astype(int)
assert i.min() >= 0 and j.min() >= 0 and i.max() < 3600 and j.max() < 3600
h = sum(dem[j+b, i+a] * abs(1-a-(u-i)) * abs(1-b-(v-j)) for a in range(2) for b in range(2))
# Smooth out individual buildings and steps before sampling every 50 metres.
for _ in range(5):
    for axis in (0, 1):
        p = np.pad(h, 1, mode='edge')
        h = (2*h + (p[:-2, 1:-1] + p[2:, 1:-1] if axis == 0 else p[1:-1, :-2] + p[1:-1, 2:])) / 4
# River near the Old Port is our zero. Quarter metres, little endian.
grid = np.maximum(0, h[::2, ::2] - 7)
print(grid.shape, grid.min(), grid.max())
np.rint(grid * 4).astype('<u2').tofile(Path(__file__).resolve().parents[2] / 'src/city/montreal.bin')
