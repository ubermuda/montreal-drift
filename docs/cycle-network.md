# Cycling network · MTL-58

`await loadCycleNetwork()` from [cycle-network.js](../src/city/cycle-network.js) loads a packaged snapshot once, without a municipal API request. Share the returned records read-only. The loader imports a separate data chunk on demand. The JSON is 2.16 MB, about 489 kB gzipped. This change supplies data only. It adds no game controls, rendering, barriers or cyclists.

## Sources and dates

| Producer | Resource and file date | Contribution |
|---|---|---|
| Ville de Montréal | [Réseau cyclable](https://www.donneesquebec.ca/recherche/dataset/vmtl-pistes-cyclables), [metadata and dictionary](https://donnees.montreal.ca/api/3/action/package_show?id=pistes-cyclables) · 2026-12-01 | Agglomeration linework, types, boroughs and service attributes. All 9,485 records in this edition say existing (`AVANCEMENT_CODE=E`). Only E is eligible. Proposed, inactive and unknown statuses must remain outside the active layer. |
| Ville de Montréal | [Géobase](https://donnees.montreal.ca/api/3/action/package_show?id=geobase) · 2026-12-16 | Official street names and motor-traffic direction joined by ID_TRC, plus a reference for estimating line placement. No nearest-name substitution when a key is absent. |
| Ville de Longueuil | [Pistes cyclables](https://www.donneesquebec.ca/recherche/dataset/pistes-cyclables-longueuil) · 2024-04-09 | South Shore TYPE and SENS. Older inventory with no explicit status, permanent ID or winter evidence. The eleven included pieces are mapped facilities whose present operation remains unverified. |

All three are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Preserve both municipalities, titles, links, licence and change notice on redistribution. Changes include projection, clipping, classification, a street join, derived offsets and decimetre rounding. The [existing map](../public/city/LICENSE.md) retains its own terms. Game road lines were used only to check alignment, never copied into the cycling records.

## IDs and coverage

The importer clips to the union of **all 8,565 game tiles**, including outer tiles. Of 9,485 Montréal IDs, 9,236 intersect in usable lines. ID 37961 has two parts. The result has 9,248 polylines including Longueuil, with 2,169 protected, 2,413 lane, 2,249 path and 2,417 shared. Gaps can reflect the map boundary, survey vintage or missing inventory. No connectors are invented between disconnected pieces.

- Use `id` for a unique line. Montréal uses `cycle:<ID_CYCL>`, with `:1` and up for additional parts. `sourceId` is the original stringified ID_CYCL, `part` is zero-based. Group by source and sourceId for the Compendium. `sourceLength` is the original whole feature length in metres, even on clipped parts.
- Longueuil uses `cycle:lg-<16 hex digits>` from SHA-256 of the original geometry serialized with Python sorted keys. `sourceId` is null. Keys are independent of input row order. Geometry revisions can change these keys and multipart edits can reorder suffixes. Check a crosswalk on refresh.
- `source` is the cycling catalog URL. `name` uses Géobase ODONYME or the French `typeLabel` when unnamed. `borough` is the municipal area label or Longueuil. `streetId` is ID_TRC or null. Zero means unavailable. A nonzero key can be missing from the newer street file.

## Evidence for placement

Coordinates are [EPSG:2950](../tools/map/areas/central.json), projected from longitude, latitude. For easting E and northing N, **x = E − 299232, z = 5040149 − N**. Each point is [x,z] in map metres before any game scale. Apply scale once. Source order is preserved. Heights, bridge decks, widths and exact riding positions are not measured here.

| Montréal type code | Game kind | Placement guidance |
|---|---|---|
| 1, 8, 9 | shared | Designated roadway, vélorue or bus-bike sharing. Inspect subtype for combined arrangements. |
| 3 | lane | Painted lane. Estimate the side and width against the game's road and parking. |
| 4, 6 | protected | Street or sidewalk-level track. Inspect separator evidence. A track label alone does not justify a physical barrier. |
| 5, 7 | path | Dedicated or multi-use trail. Keep independent alignment unless a local check establishes a conflict. |

Longueuil uses French labels directly. Multifunctional trails map to path, bandes to lane, chaussées désignées to shared and directional pistes to protected as an **estimate**. Unknown classifications fall back to other.

- `type`, `subtype`, `separator` and `revStatus` retain Montréal codes alongside French labels. In Longueuil, type and subtype are the original TYPE and SENS text. `lanes` preserves unusual source values including 0 and 8. Never multiply those values blindly into width. No width field was supplied.
- `streetDirection` is Géobase SENS_CIR (1 with street digitization, −1 against, 0 both). `orientation` estimates agreement of cycle point order with the street from the projected quarter and three-quarter points, and is null if progress is less than a quarter of line length or unavailable. Multiply only when both are known to estimate **motor traffic** relative to point order. Respect subtype 44 bidirectional, 40 unidirectional, 30 contraflow and mixed configurations such as 31 and 43. No travel direction follows from point order alone.
- `offset` is the unsigned median distance in metres to the joined street at 25%, 50% and 75% along the part. **Do not add it to the points.** `side` estimates left or right relative to stored point order only if all three distances are between 1 and 15 m and their signed cross products agree. Otherwise it is null. These describe map alignment, not a surveyed lane side. A nearby crossing or stale join can mislead.
- Of matched playable lines, 2,375/2,398 painted lanes and 1,732/1,964 street tracks have a rounded median offset below 1 m. Separately, measuring each clipped midpoint against the nearest traffic polyline in the committed road squares gave median distances of 0.55 m (3), 0.59 m (4), 12.3 m (5) and 81.25 m (7). The latter comparison includes all lines of each code, even without a join. Traffic omits some paths and streets.
- Example **cycle:23149** starts at [1110.8, −976.2] on Avenue Viger Est. Median Géobase offset 0 m, game midpoint distance 1.43 m. **cycle:24914** on Rue Saint-Antoine Ouest is estimated left by 1.9 m against Géobase but only 0.3 m from game traffic. For both, inspect curb, parked cars, BIXI clearances and intersection openings before placement. Check bridge surfaces separately, especially Longueuil near Jacques-Cartier.
- `rev` recognizes PE, TR, EV and TM (434 parts). SO, INC and null are not positive evidence. REV maturity is independent of facility status. `winter` is SAISONS4 (6,594 yes, 2,642 no, 12 unknown including Longueuil). `protectedWinter` is PROTEGE_4S. Four-season designation does not guarantee clearing today. `routeVerte`, `bikeBox`, `counter` and `display` also preserve yes/no/unknown.

## Reproduce from the repository root

Use Python 3.13 with pyproj 3.8.0 and Shapely 2.2.0. The links are rolling resources. [The generator](../tools/cycle_network.py) pins all three SHA-256 values and rejects changed inputs. Retain the original files outside the checkout for exact replay. If a publisher replaces a file, review the edition, codes, counts, licence and regressions before updating the pins.

```sh
cache=$(mktemp -d)
curl -fSL -A 'Mozilla/5.0' 'https://donnees.montreal.ca/dataset/5ea29f40-1b5b-4f34-85b3-7c67088ff536/resource/0dc6612a-be66-406b-b2d9-59c9e1c65ebf/download/reseau_cyclable.geojson' -o "$cache/cycles.geojson"
curl -fSL -A 'Mozilla/5.0' 'https://donnees.montreal.ca/dataset/984f7a68-ab34-4092-9204-4bdfcca767c5/resource/9d3d60d8-4e7f-493e-8d6a-dcd040319d8d/download/geobase.json' -o "$cache/streets.json"
curl -fSL 'https://www.donneesquebec.ca/recherche/dataset/ad979f6e-f4b3-4fe6-802a-87de878d952a/resource/63a51747-f01e-46be-ad4e-a60328a6b8e0/download/pistecyclable.json' -o "$cache/south.json"
uv run --python 3.13 --with pyproj==3.8.0 --with shapely==2.2.0 python tools/cycle_network.py \
  "$cache/cycles.geojson" "$cache/streets.json" "$cache/south.json" > "$cache/network.json" &&
  cmp "$cache/network.json" src/city/cycle-network.json
node --test test/cycle-network.test.js
```

The packed file contains label dictionaries and rows of key, part, attributes, side, offset, orientation and alternating x/z deltas in decimetres. Use the loader rather than indexing the rows. No map rebuild is involved.
