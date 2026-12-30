# Parc La Fontaine

![Spillway bridge in summer](bridge.png)
![The island and the two basins in winter](winter.png)

These views use the streamed game tiles with a daylight camera. The stage and chalet are separate models. The Compendium entry extends `lead:L678`.

## Source and refresh

The site database derives from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. The [map extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-73.578,45.520,-73.565,45.532) was retrieved 29 December 2026 Montréal time. It supplies [the park](https://www.openstreetmap.org/way/4767368), paths, tree points, four lamps, the [upper](https://www.openstreetmap.org/relation/14474534) and [lower](https://www.openstreetmap.org/relation/14482536) ponds and [both](https://www.openstreetmap.org/way/433686254) [bridges](https://www.openstreetmap.org/way/433686256). The [cascade photograph](https://commons.wikimedia.org/wiki/File:Footbridge_over_the_cascade_in_La_Fontaine_Park,_black_and_white.jpg) informed the railing and lantern shapes. No photo pixels are used.

Ground elevations use Natural Resources Canada’s [2023 CMM bare-earth survey](https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/QC-600023_52_CMM_2023-1m-dtm.tif) under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). The generator samples 4 m windows on a 10 m lattice, subtracts the game's 7 m datum and blends into the frozen grid within 40 m of the perimeter. The basins use approximate levels from the survey with a simplified grade transition at the spillway. They retain the city's traversable seasonal water convention. Steps use slopes. Path widths, tree dimensions, banks and bridge details are estimates. [Construction](https://montreal.ca/articles/travaux-dans-le-parc-la-fontaine-projets-en-cours-49233) and closures are not live.

Save the linked OSM extract locally. From the repository root run the following with Python, Shapely 2.1+, NumPy, pyproj and rasterio. The generator reads the federal raster by range and reads existing tiles without rebuilding them. Review the way and relation IDs before refreshing.

```sh
python3 tools/map/la_fontaine.py /path/to/map.json
node --test test/park.test.js
```

The patch replaces only snow, grass and water faces in 14 local tiles. Trees use the ordinary instancing, season and collision systems. Bridge rails and lanterns use the tile collision rings. Geometry and collisions leave with the tile. The same ground function sets the cuts for roads, trails and cycle paint. The optional JSON can be omitted to retain the original city.
