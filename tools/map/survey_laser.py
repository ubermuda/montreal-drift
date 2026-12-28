"""Natural Resources Canada laser scan (2023, 1 m) -> height grid above the street, for buildings no other source measured.

Usage: survey_laser.py AREA.json OUT.npz   (reads only this area out of the national file, over the network)
"""
import json, sys
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from import_osm import bounds, origin

SOURCE = '/vsicurl/https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/QC-600023_52_CMM_2023-1m-%s.tif'
MARGIN = 60

def main(area_file, out_file):
    area = json.load(open(area_file)); ox, oy = origin(area); x0, y0, x1, y1 = bounds(area)
    x0, y0, x1, y1 = x0 - MARGIN, y0 - MARGIN, x1 + MARGIN, y1 + MARGIN
    def read(kind):
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(SOURCE % kind) as f, \
             WarpedVRT(f, crs=f"EPSG:{area['epsg']}", transform=from_origin(ox + x0, oy + y1, 1, 1), width=x1 - x0, height=y1 - y0, resampling=Resampling.nearest) as v:
            a = v.read(1).astype('f4'); a[a < -100] = np.nan; return a[::-1]
    ground, top = read('dtm'), read('dsm')
    np.savez_compressed(out_file, ground=ground.round(1), top=top.round(1), corner=[x0, y0], origin=[ox, oy])
    print(f'{np.isfinite(top).mean():.0%} measured, ground from {np.nanmin(ground):.0f} to {np.nanmax(ground):.0f} m')

if __name__ == '__main__': main(*sys.argv[1:3])
