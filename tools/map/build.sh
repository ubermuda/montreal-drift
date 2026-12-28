#!/bin/sh
# Rebuild the map: tools/map/build.sh   (see build.py; only what changed is made again)
# --fresh central downloads the sources of the middle again. MODELS=path says where the city's building models are.
set -e
cd "$(dirname "$0")/../.."
uv run -q --no-project --python 3.13 --with shapely==2.2.0 --with pyproj==3.8.0 --with mapbox-earcut --with numpy --with rasterio python tools/map/build.py "$@"
