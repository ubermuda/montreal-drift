# Cycling infrastructure · MTL-58

The [municipal network](../cycle-network.md) supplies the location, class and season of each line. Sources are Ville de Montréal’s [Réseau cyclable](https://www.donneesquebec.ca/recherche/dataset/vmtl-pistes-cyclables) and [Géobase](https://donnees.montreal.ca/api/3/action/package_show?id=geobase), plus [Ville de Longueuil](https://www.donneesquebec.ca/recherche/dataset/pistes-cyclables-longueuil), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [city’s guide to facility types](https://montreal.ca/services/carte-des-pistes-cyclables). The layout uses the [game map](../../public/city/LICENSE.md), including © OpenStreetMap contributors (ODbL), and existing terrain. Projected lines are clipped and matched to game streets. All widths, side placement, transitions, colours, paint, crossings and separation details are estimates for the game.

## What a driver sees

- The street matcher checks proximity and heading. Paired unidirectional tracks, opposing lanes and paired lanes on two-way streets use both curbs. A single lane needs side evidence. A two-way track without side evidence, a sidewalk track or a bus-sharing record gets no guessed position. Narrow streets can lose the lane entirely. Street widths allow 1.25–1.6 m for a painted lane or up to 2.05 m for a track, leaving at least 6 m through the middle on straight sections.
- Bicycle symbols alone mark shared roads. Painted lanes have white lines, tracks have a contrasting surface, and supported separator types get hatching. REV tracks get a teal buffer. These are flat cues. The game adds no barricades, raised edges or new collision bodies. Crossings use green with white blocks when a transverse street and continuation are both detected. Individual markings and crossing priorities have not been surveyed.
- Independent paths follow the source line with an estimated width of 3 m. Code 44 gets a dashed centreline. Parallel overlaps with motor roads are dropped. The ribbons use the same elevation grid and triangle cuts as the street. Bridges, ice, race kerbs, props, buildings and installed BIXI racks are checked at tile construction. The checks sample footprints, so tight corners, tile boundaries and racks changed by a later live update can still have gaps or overlaps. Grades below the grid resolution, curb ramps and bridge paths remain unresolved.
- Default snow hides records without explicit four-season service. Snow cover of 0.5 is the visual threshold, matching the snowbanks. This estimates appearance and says nothing about current clearance. Parking is reserved on matched all-season pairs before both instances and collision bodies are built. Other conflicting markings break around cars. Season changes only change the draw range.
- The packaged data loads alongside the city. If unavailable, the city still loads. The index selects nearby sections, and each populated tile owns one disposable geometry sharing one procedural paint atlas. There is no per-frame network scan.

## Saint-Denis REV clearance

The municipal data splits four short medians into opposite one-way branches while the game street stays on one axis. Neither branch passed the original 2.5 m match in the middle. The matcher now uses the common chord only for paired REV tracks with the same name, matching endpoints, opposing street directions and intermediate points on opposite sides within 5 m. The 70 m length cap and 5 m tolerance are estimates. Both IDs stay attached to their respective sides. A physically split street such as the approach to Rosemont cannot safely take a mirrored pair on each branch. Omit that paint where the carriageways run alongside each other. The split on Peel also loses one unsupported strip (33607).

The old 3 m inside edge left only 0.45 m beyond the 2.55 m travel line on an 11 m street. A 1.25 m REV strip now fits between 3.70 m and 4.95 m from the axis, including clearance for a tyre 0.8 m from the travel line. Tapers respect the same inner limit. The game’s street width, steering and terrain are unchanged.

For the regression check, trace the mapped Saint-Denis lanes nearest a 2 m offset between Sherbrooke and Jean-Talon in both directions. Sample the horizontal cross-section of the drawn REV triangles at roughly 1 m intervals. In both winter and summer the four previously missing ranges had paint at all 180 samples per direction. Of 4,394 northbound and 4,395 southbound samples, none intersected the right tyre or car centre. Other lanes and wider vehicles can have different clearances. Four simulated drives at a target of 36 km/h with moving traffic off covered 17.39 km without a collision, stall or unexpected deck change. Gaps remain near Cherrier and the des Carrières split where placement is unsupported.

| Duluth before | Same approach in winter | Southbound in summer |
|---|---|---|
| ![Original break](duluth-before.jpg) | ![Paired tracks through the block](duluth-winter.jpg) | ![Clearance near Mont-Royal](mont-royal-summer.jpg) |

## Coverage and verification

Run `node tools/cycle-coverage.mjs` for a read-only check on the 460 committed tiles. To regenerate, run `node tools/cycle-coverage.mjs /path/to/full/city --write` with the same map.json and the 8,105 outer files under outer/. Omit --write to compare a full cache. The only output file on refresh is src/city/cycle-coverage.json. Regenerate after network, layout or placement changes. Run `node --test test/cycle-tracks.test.js` to exercise clearance, seasonal changes, clipping, disposal and IDs.

The full-map audit generated at least one strip for 4,957 of 9,248 line parts on 2,793 tiles, including 417 parts in the central subset and 178 REV parts overall. Another 4,291 parts have no generated geometry. These counts measure IDs at default parking and offline rack settings. A partial strip counts once even if the rest of its line is omitted. The Compendium reads the saved IDs without importing Three.js.

| Class | Any season | Snow |
|---|---:|---:|
| Shared | 2,124 | 1,731 |
| Painted | 716 | 580 |
| Protected | 380 | 368 |
| Path | 1,737 | 600 |

The Saint-Denis pilot sampled both directions on 44 long segments in the Sherbrooke–Jean-Talon area. Static collision runs covered 2.87 km total with no hits. Each drive covered a short section of one segment. A separate browser drive with 35 traffic vehicles showed 9 additional draws and 1,842 additional triangles at one camera position. Full-cache median and 95th percentile strip and geometry construction times were 0.47 and 3.38 ms in a local Node run, excluding indexing, parking, city loading and GPU work.

| Saint-Denis toward downtown | Reverse approach |
|---|---|
| ![REV toward downtown](rev.png) | ![Reverse approach](reverse.png) |
| **Changing width at a crossing** | **Driving with traffic** |
| ![Taper and through crossing](crossing.png) | ![Driver camera](drive.png) |
| **Villeneuve Ouest** | **Multi-use path near 260, −3085** |
| ![Cleared paired lanes](lane.png) | ![Winter trail](path.png) |
