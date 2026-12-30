# Road surfaces

Open the Compendium, select **Road surfaces** and search for a street, material or OSM way number. Each record distinguishes the source tag from the estimated finish. An exact ID such as `surface:1379115495` identifies one way across tile boundaries.

## Chemin Olmsted

Of 15 pedestrian ways named Chemin Olmsted, nine are tagged `compacted`, one `gravel`, three `asphalt`, one `concrete` and one `paving_stones`. The brown dirt appearance estimates the colour and texture of compacted ground. The tag alone does not identify the soil or aggregate. The [long compacted section](https://www.openstreetmap.org/way/1379115495) and [gravel approach](https://www.openstreetmap.org/way/257003494) retain their individual finishes.

The game already lets the player drive here. Real motor vehicle restrictions include `no` and `private`. The supplement changes appearance only. It does not change access, traffic, GPS routing, collisions, elevation, tyre grip or braking. The previous weather response still applies across the city.

Chrome captures use default winter dusk and a simulated clear summer noon. The existing terrain tilts the car on the mountain slope.

| [Compacted](http://localhost:5173/city.html?x=-1053&z=-783&heading=.08) | Same point in winter |
|---|---|
| ![Estimated dirt finish](road-surfaces/dirt-day.jpg) | ![Packed earth under snow](road-surfaces/dirt-snow.jpg) |
| [Gravel](http://localhost:5173/city.html?x=-794.8&z=-1189.4&heading=-2.34) | [Asphalt](http://localhost:5173/city.html?x=-1641.8&z=-68.7&heading=-.422) |
| ![Gravel on Olmsted](road-surfaces/gravel-day.jpg) | ![Asphalt on Olmsted](road-surfaces/asphalt-day.jpg) |

The west end uses existing municipal multi-use path geometry. The game estimates alignment by checking nearby compacted ways against cycling segments 27524, 27525 and 26932. Only the bicycle markings follow seasonal availability.

![Western path under snow](road-surfaces/west-snow.jpg)

## Coverage and limits

The source scan finds 77,667 ways whose approximate midpoints fall on playable tiles, using the map importer's main road classes plus Chemin Olmsted. It excludes bridges, underground and covered roads, parking aisles, drive-throughs and area polygons. Of these ways, 58,173 have asphalt tags. They use the usual pavement, with individual asphalt records included for Olmsted. The 14,247 ways missing surface tags and 28 uncommon or unsupported tags keep the default appearance. No material is inferred from a road name or class.

The Compendium covers 5,222 selected ways. The audit found at least one matching face or path strip for 5,186 ways across 2,660 candidate tiles. The remaining 36 have unknown rendering coverage. Counts describe source ways, not road length or complete coverage.

| OSM tags | Appearance | Ways | Matched |
|---|---|---:|---:|
| dirt, ground, compacted | Packed earth | 70 | 70 |
| gravel, fine_gravel, pebblestone | Gravel | 169 | 169 |
| unpaved | Generic unpaved, composition unknown | 1,983 | 1,979 |
| concrete, concrete:plates, concrete:lanes | Concrete | 1,982 | 1,968 |
| paving_stones, sett, cobblestone | Stone blocks | 601 | 590 |
| paved and Olmsted asphalt | Standard pavement | 417 | 410 |

The game indexes nearby line pieces by tile, then matches each draped road triangle at its centre against the existing street name, width and nearest centreline. A finish uses the road tag's low byte. Ground triangles keep their shape and do not require a second pass. Positions, widths and boundaries are approximate. Short segments, intersections and narrow corners may have gaps. The western path adds one ground mesh per affected tile beneath seasonal paint. If the optional local data file is missing, the original pavement remains available.

## Sources and reproduction

The [road surface database](../src/city/road-surfaces.json) derives from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/) dated 26 December 2026 UTC. The database is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Source PBF SHA-256 `fa9aa49c40c6206d32dd4b48d1554993b6102920ac55cf2d124e129330b15733`.

Western path geometry comes from [Ville de Montréal, Réseau cyclable](https://donnees.montreal.ca/api/3/action/package_show?id=pistes-cyclables), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), projected and clipped as described in [Cycling network](cycle-network.md).

Run from the repository root with a local PBF and one or more existing tile caches containing `outer/*.tile`. The audit supplements the checked-in central tiles. It refuses to overwrite the coverage snapshot if a candidate tile is missing. Neither script writes to the city map.

```sh
uv run --with osmium --with pyproj --with shapely python tools/road-surfaces.py /path/to/montreal.pbf
node tools/road-coverage.mjs /path/to/tile-cache
node --test test/road-surfaces.test.js
```
