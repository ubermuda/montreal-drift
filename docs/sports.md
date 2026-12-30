# MTL-60 · Montréal sports grounds

The [Ville de Montréal park directory](https://montreal.ca/en/places/parc-la-fontaine) confirms outdoor tennis, soccer, baseball and beach volleyball at Parc La Fontaine. The mapped footprints come from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/). The derivative sports database is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Each Compendium row links to its own source way. Data reflects the extract dated 26 December 2026. Current access, seasonal availability and exact equipment are unverified.

![Winter courts from above](sports/winter.jpg)
![Summer ball fields, soccer, tennis and sand areas](sports/summer.jpg)
![Driving beside the net](sports/drive.jpg)

## Coverage

1,760 unique pitch ways have centroids in playable tiles. The count includes private facilities and grouped areas. One polygon can represent several courts. Counts by sport are 513 tennis, 411 soccer, 264 basketball, 217 boules, 190 baseball, 71 beach volleyball, 61 pickleball, 16 American football, 12 Canadian football and 5 volleyball. Exclusions include open ways, explicitly indoor or rooftop pitches, multisport tags, oversized complexes and competing layouts with significant overlap. Missing or outdated map features remain possible.

Within [Parc La Fontaine](https://www.openstreetmap.org/way/4767368), the snapshot contains 14 tennis courts, two baseball fields, two boules areas, one shared sand volleyball footprint and one soccer field. The shared sand area has no individual court boundaries, so it has no guessed nets. Ten additional mapped fence ways follow the tennis, soccer, baseball and sand areas. They are part of the scene, excluded from the pitch count. An explicit way list in the generator keeps unrelated fences out. Gates and fence heights are unresolved. Closed outlines can keep a car out.

The renderer estimates internal geometry for 940 pitches. Near-rectangular single courts and fields within the ranges in sports-layout.js get local-axis paint and equipment. The two park diamonds use the mapped foul-edge endpoints and home corners of ways [189081238](https://www.openstreetmap.org/way/189081238) and [189081239](https://www.openstreetmap.org/way/189081239). Review the vertex indices if replacing the extract. Other shapes get their surveyed surface only. Materials, white lines, dimensions of fittings, net mesh, goals, hoops, bases and winter cover are visual estimates. Equipment remains in winter. Collision uses thin static footprints along net and fence runs, goal backs and sides, and hoop posts.

## Terrain and streaming

The bundled overlay is about 131 KB gzipped. Missing data leaves the original terrain. The 774 owning tiles each add a single batch while loaded. The tile owns the geometry and solid rings together. Generic tree props inside pitch boundaries are filtered before instancing and collision, including at neighbouring tile edges. Surface and paint follow the existing 10 m park and 50 m city terrain triangles with 3.5 to 7.5 cm visual clearance. There is no elevation step in physics. No separately verified grading, curbs or retaining walls are implied. Local terrain can slope more than a real court. Existing roads, approaches and park paths remain independent.

For inspection use /city.html?x=308&z=-2945 for tennis, x=163 and z=-3046 for soccer, or x=129 and z=-2970 for the western diamond. The tests drive toward the first tennis net from both baselines and check scaled collision removal.

## Reproduce only this supplement

With Python, osmium 4.4.0, pyproj 3.8.0 and shapely 2.2.0, run these commands from the repository root. BBBike rotates its download. For a byte-identical rebuild use the original Montreal.osm.pbf with SHA-256 fa9aa49c40c6206d32dd4b48d1554993b6102920ac55cf2d124e129330b15733.

```sh
python3 tools/sports.py data/montreal.pbf
node --test test/sports.test.js
```

The generator reads the tile directory in map.json and uses the central EPSG:2950 origin. Its sole output is src/city/sports.json. No map build or runtime external requests are needed.
