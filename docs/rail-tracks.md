# Montréal railway track data

The network covers playable map tiles from Sainte-Anne-de-Bellevue to Pointe-aux-Trembles, including the portions of the river crossings and South Shore inside the map. It comes from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/) dated 26 December 2026 UTC. The derived track database in [rail-data.js](../src/city/rail-data.js) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

![Track centrelines over the game map. Dashes mark tunnels and building passages.](rail-tracks/coverage.png)

The overview shows the decoded data over the game's road and land outlines. Parallel rails and sidings can overlap at this scale.

| OSM railway tag | Ways | Bridge ways | Tunnel or building passage ways | Approx. track km |
| --- | ---: | ---: | ---: | ---: |
| rail | 2,037 | 242 | 94 | 940.7 |
| light_rail | 155 | 58 | 18 | 97.4 |
| subway | 124 | 0 | 116 | 114.0 |

Lengths sum the projected centrelines of individual tracks, including 904 yard ways. A way can cover only part of a bridge, tunnel or route. These counts describe the source geometry. They cannot establish service frequency, operational status or unique structure counts. The extract excludes features tagged as disused, abandoned, proposed or under construction, as well as platforms, miniature railways and funiculars. Missing source tags and changes since the snapshot can affect coverage.

## Using the tracks

Call `await loadRailTracks()` from [rail-tracks.js](../src/city/rail-tracks.js). The first call requests a local chunk, about 165 KB compressed. Concurrent callers share the same promise's result. Treat it as read-only. A failed import yields an empty list and allows a later call to retry. No external data service is needed during play.

- `id` is `osm-way-<number>`. If clipping ever creates additional parts, they get suffixes `-1`, `-2`, etc. `sourceId` is the numeric OSM way ID and `sources[0]` links to it. This edition has one part per way.
- `points` contains unscaled `[x, z]` pairs in map metres, east and south positive, using the same rounded EPSG:2950 origin as the map. The importer clips lines to the union of playable tiles. It retains intermediate nodes and stores differences in integer centimetres. The precision of the encoding does not indicate survey accuracy.
- `kind`, `name`, `operator`, `service` and `usage` carry the source tags. Missing text stays empty. Operator lists keep their original spelling and separators. For example, [way 4313107](https://www.openstreetmap.org/way/4313107) lists multiple operators.
- `bridge` and `tunnel` are flags. `bridgeType` and `tunnelType` preserve raw values, including [viaduct](https://www.openstreetmap.org/way/37924623) and [building_passage](https://www.openstreetmap.org/way/541775180). `layer` is relative stacking order and defaults to zero when absent. A zero layer can still have a bridge or tunnel tag.
- The data supplies no measured vertical profile. Any deck height, grade, tunnel depth or terrain adjustment needs to be labelled as an estimate. Long straights can span several tiles between vertices, including the [Mount Royal REM tunnel](https://www.openstreetmap.org/way/752898880). Sample along segments when placing geometry. The eight subway ways without a tunnel tag are yard tracks.

## Reproducing the supplement

Use the same `Montreal.osm.pbf` snapshot as the [sports overlay](sports.md), SHA-256 `fa9aa49c40c6206d32dd4b48d1554993b6102920ac55cf2d124e129330b15733`. BBBike rotates the download. Review the affected tags, coverage and test expectations before changing the pinned digest for a later edition.

From the repository root with Python 3.11 or newer, osmium 4.4.0, pyproj 3.8.0 and shapely 2.2.0 installed, run

```sh
python3 tools/rail_tracks.py data/montreal.pbf
node --test test/rail-tracks.test.js
```

Only `src/city/rail-data.js` is generated. The importer reads the existing map manifest and projection configuration without rebuilding any tiles.
