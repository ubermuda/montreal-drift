# Rue Panet · René-Lévesque Est to Sainte-Catherine Est

[Drive toward Sainte-Catherine](https://montreal-drift.pages.dev/?x=1460&z=-1960.6&heading=0.987) · [Reverse view toward René-Lévesque](https://montreal-drift.pages.dev/?x=1304&z=-2063.6&heading=-2.154)

[Street survey and matching game views](survey.md) · [Overhead](views/above.jpg) · [West before](views/before-even.jpg) and [after](views/after-even.jpg) · [East before](views/before-odd.jpg) and [after](views/after-odd.jpg)

![Panet facing Sainte-Catherine](views/after-even.jpg)

## Coverage

Search the Compendium for `Rue Panet René-Lévesque Sainte-Catherine`. The [schedule](../../src/city/panet-sites.json) covers both first rows of buildings between the inside corners, including the returns at Sainte-Rose and the recessed western frontage on Sainte-Catherine. It stops at the intersections. Rear buildings behind this row and the opposite blocks across the end streets are outside the study. The mapped western setback stays open.

The 29 game footprints retain their IDs, external outlines and church alias. The church and tower share an entrance. Two passages open below the upper floors in the mesh and the loaded collision rings. The rest of the original tile remains untouched. Tiles 5_7 and 5_8 each add one combined building mesh, 37,026 triangles in total. Footprint signatures keep the plain shell in place if its outline changes.

## Evidence and estimates

- [Map attribution and licences](../../public/city/LICENSE.md). The committed collision rings, roof heights, GPS and street names use the existing game map including © OpenStreetMap contributors (ODbL). Panet passes through (1479.3, −1947.9), (1376.2, −2015.9) and (1285.5, −2075.9) in game metres.
- [Québec cultural heritage register, École Saint-Pierre](https://www.patrimoine-culturel.gouv.qc.ca/detail.do?id=110807&methode=consulter&type=bien). The 1212 Panet model uses four levels, cut stone, a false mansard, pedimented dormers, glass doors, a canopy and stairs. Opening spacing, two risers and the landing dimensions are estimates.
- [Église de Saint-Pierre-Apôtre](https://www.patrimoine-culturel.gouv.qc.ca/rpcq/detail.do?id=95465&methode=consulter&type=bien), [Conseil du patrimoine religieux du Québec](https://www.patrimoine-religieux.qc.ca/wp-content/uploads/2025/01/bulletin-v8-no2.pdf#page=1) and [mapped site](https://www.openstreetmap.org/way/200995779). The pointed openings, rose window and spire interpret the Gothic stone church. The tower occupies a separate mapped rectangle facing Visitation. Its entry position, height above the shell, gables and simplified Panet rear are estimates.
- The [survey](survey.md) records the December 2026 review of street imagery and overhead context. The initial pass screenshots in this directory predate this review. Use the views linked from the survey for the updated homes.

## Grade and verification

The 27 main and 12 secondary Panet and corner paths start at terrain height. The tower steps are on Visitation. Short concrete flights have solid collision. Iron flights use individual tread footprints until the underside clears a car. The upper return flights above the elevated platforms at 1265–1293 are decorative. Their sunken basement approaches use two local terrain depressions. The openings under the salmon row and the two halves near 1305 are estimated at 3.2 m wide and 3.5 m high. Gates, paving, curb cuts and parking are a separate streetscape contribution. The open shells here make no claim about public vehicle access.

Run `node --test test/panet*.test.js test/contribution-data.test.js` to check real tile identity, geometry budgets, stairs, removal, approach paths, both passage drives, street driving in both directions and Compendium coverage. With Vite dev use the query strings above on /city.html. The production site uses / via tools/site.sh. The southbound view tests the reverse approach on a one-way segment.
