# Saint-Denis street furniture · MTL-51

Only Rue Saint-Denis from Sherbrooke Est to Jean-Talon Est, including the first 150 metres either side. The boundary follows the mapped secondary carriageways between OSM junctions 9017465725 and 8934330757. Both sides of the railway split are buffered. Flat ends stop at the two junctions. A location is an individual object in the Compendium. The city uses a smaller placement file.

| Type | Recorded | Placed | Held for review |
|---|---:|---:|---:|
| Public tree | 2,324 | 1,284 | 1,040 |
| Fire hydrant | 153 | 52 | 101 |
| Explicit utility pole | 0 | 0 | 0 |

## Evidence and dates

- Ville de Montréal, [Arbres du domaine public](https://donnees.montreal.ca/dataset/arbres), consolidated file dated 2026-12-29. The ID combines ARROND, INV_TYPE and EMP_NO. A location number can survive replanting. The inventory includes old readings, approximate positions and gaps in parks. The record component confirms the published entry only. Species and measured stem diameter inform an estimated winter tree shape and scale.
- Ville de Montréal, [Poteaux de signalisation](https://donnees.montreal.ca/dataset/poteaux-signalisation), 2026-12-30. All supports are exclusion points, including wooden and hydrant-mounted posts. A support does not establish that a utility uses the pole.
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [streets and access](../tools/pilot-furniture/roads.ql) and [hydrants](../tools/pilot-furniture/water.ql), Overpass base 2026-12-30 03:52:49 UTC. Hydrant IDs use permanent OSM node numbers. Municipal hydrant data was unavailable during import. Of 52 placed nodes, 37 specify a pillar and 15 have an unknown subtype. Their above-ground appearance, orientation, snow flags and colour are estimates. Wall and underground types are ineligible.
- Neither power=pole nor man_made=utility_pole returned a node inside the corridor. A second check including telecom=pole, utility=pole and man_made=pole with utility tags produced the same 17 candidates in the wider query rectangle, all outside. This leaves a coverage gap. Do not infer poles or wires from sign records.
- Municipal data is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes include projection to game metres, clipping, filtering, joining and estimated placement. Preserve city attribution and the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) terms of the combined database. The existing [BIXI snapshots](bixi.md) supply additional exclusion zones.

## Placement and terrain

No point is moved to fit. The first clearance failure is reported with the unplaced row. The importer checks the actual tile geometry and parked cars after parking rules. Tree bases and hydrants use the existing draped road sampler, model instances, shadows, collisions and damage effects. The tile owner releases them on unload. No grading or changes to stairs, REV paths, docks or buildings are introduced. Terrain follows the 50 m grid. Local curb heights, stairs and individual driveway cuts have not been surveyed. Bridge and rail approaches with uncertain placement stay subject to clearance checks.

| Exclusion | Minimum distances used in metres |
|---|---|
| Mapped cycleway, entrance or service access, pedestrian line | 1.85, 2.1, 0.85 |
| Junction, crossing, game carriageway edge | 9, 2.5, 0.45 |
| BIXI dock line including ends or station without layout, parked car | 3.5, 3 |
| Sign support, existing street prop, building | 1.25, 1.4, 1.5 |
| New or retained tree or hydrant | 3.5 |

Deck envelopes are excluded. There were no new placements within 1.85 m of the municipal cycle linework in MTL-58 snapshot 6ae6ae9. Some municipal lines follow street centres. OSM provides separate REV lane lines. Unmapped driveways, moved signs or updated stations can still require manual review.

Within the pilot the overlay retires generated hydrants and replaces base trees within 4 m of inventory points. Unrelated trees and other props stay. Removal keys use original CTY1 coordinates at 1/64 m. Missing data or a missing removal key leaves the base tile intact. The unmodified map remains the fallback.

## Review and refresh

[Northbound](pilot-furniture/north.jpg) · [Above near Rachel](pilot-furniture/north-above.jpg) · [Southbound](pilot-furniture/south.jpg) · [Above near Rosemont](pilot-furniture/south-above.jpg)

Use /city.html?x=-590&z=-2316.6&heading=0.992 and /city.html?x=-2260&z=-3400.7&heading=-2.15 for the two drive checks. Review the combined signs, buildings and cycling layout before extending the corridor.

See [tree profiles](tree-profiles.md) for current measurements. In the original pilot across 43 affected tiles, counting just tree and hydrant models, instances fell from 4,800 to 3,928, batches from 171 to 161 and triangles from 818,414 to 680,420. Applying all patches took a median 2.23 ms over 101 local Node runs. This is tile preparation work, separate from frame time. In one Chrome view near Rachel with 31 tiles loaded, draws went from 166 to 161 and triangles from 549k to 506k. Traffic and streaming vary.

From the repository root use a matching existing tile directory with outer tiles, curl, Node and uv. No map rebuild is required. The scratch files hold dated municipal and OSM inputs. A new download changes dates and possibly counts. Inspect the resulting source IDs, changed clearances and screenshots before updating the tests.

```sh
scratch=$(mktemp -d)
python3 tools/pilot-furniture/download.py "$scratch"
uv run --python 3.13 --with shapely==2.2.0 --with pyproj==3.8.0 tools/pilot-furniture/build.py "$scratch" "$PILOT_TILES"
uv run --python 3.13 --with shapely==2.2.0 --with pyproj==3.8.0 tools/pilot-furniture/test_masks.py
PILOT_TILES="$PILOT_TILES" node --test test/pilot-furniture.test.js
node tools/pilot-furniture/measure.mjs "$PILOT_TILES"
npm test
npm run build
```
