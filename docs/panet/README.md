# Rue Panet · René-Lévesque Est to Sainte-Catherine Est

[Drive toward Sainte-Catherine](https://montreal-drift.pages.dev/?x=1460&z=-1960.6&heading=0.987) · [Reverse view toward René-Lévesque](https://montreal-drift.pages.dev/?x=1304&z=-2063.6&heading=-2.154)

![Panet, Sainte-Rose and both ends of the block](panet-above.jpg)

[Northbound](panet-north.jpg) · [Southbound](panet-south.jpg) · [Stoops](panet-plex.jpg) · [Sainte-Catherine](panet-corner.jpg) · [Former school](panet-school.jpg) · [Church rear](panet-church.jpg) · [Visitation tower](panet-spire.jpg)

## Coverage

Search the Compendium for `Rue Panet René-Lévesque Sainte-Catherine`. The [schedule](../../src/city/panet-sites.json) covers both first rows of buildings between the inside corners, including the returns at Sainte-Rose and the recessed western frontage on Sainte-Catherine. It stops at the intersections. Rear buildings behind this row and the opposite blocks across the end streets are outside the study. The mapped western setback stays open.

There are 29 game footprints and 28 estimated access points. The church and tower share one entrance. Counts describe game geometry, not a property or occupancy survey. Existing IDs, church alias, mapped wall outlines and building collision remain in use. Tiles 5_7 and 5_8 each add one combined mesh (23,005 triangles in total). Matching by footprint signature leaves the original shell if the outline changes. Remove a schedule entry before adding a bespoke replacement.

## Evidence and estimates

- [Map attribution and licences](../../public/city/LICENSE.md). The committed collision rings, roof heights, GPS and street names use the existing game map including © OpenStreetMap contributors (ODbL). Panet passes through (1479.3, −1947.9), (1376.2, −2015.9) and (1285.5, −2075.9) in game metres.
- [Québec cultural heritage register, École Saint-Pierre](https://www.patrimoine-culturel.gouv.qc.ca/detail.do?id=110807&methode=consulter&type=bien). The 1212 Panet model uses four levels, cut stone, a false mansard, pedimented dormers, glass doors, a canopy and stairs. Opening spacing, two risers and the landing dimensions are estimates.
- [Église de Saint-Pierre-Apôtre](https://www.patrimoine-culturel.gouv.qc.ca/rpcq/detail.do?id=95465&methode=consulter&type=bien), [Conseil du patrimoine religieux du Québec](https://www.patrimoine-religieux.qc.ca/wp-content/uploads/2025/01/bulletin-v8-no2.pdf#page=1) and [mapped site](https://www.openstreetmap.org/way/200995779). The pointed openings, rose window and spire interpret the Gothic stone church. The tower occupies a separate mapped rectangle facing Visitation. Its entry position, height above the shell, gables and simplified Panet rear are estimates.
- Reviewed 30 December 2026. The other building treatments are illustrative. The distribution of residential, service and shopfront styles, storeys, cornices, balconies, glazing, materials and door locations follows the game footprints, heights and local address context. No current occupants or accessible entrances are asserted.

## Grade and verification

The committed terrain samples approximately 13.00, 13.00 and 13.27 m at the three centreline junctions. Preserve the continuous street grade and sample it again at each outer landing. Sixteen short, non-driveable stoops have solid collision, 15.5 cm risers, 30 cm runs and a 78 cm landing. Flights of three or more have rails. The other thresholds meet terrain directly. Clear nearby snowbanks to expose the approaches. The attached tower owns the church steps. No separate ramp, retaining wall or public driveable flight was verified. Street fixtures, curbs and crossings are a separate streetscape pass.

Run `node --test test/panet-block.test.js test/contribution-data.test.js` to verify real tile identity, replacement, stairs, removal and Compendium coverage. With Vite dev use the query strings above on /city.html. The production site uses / via tools/site.sh. The southbound view is a game test of the reverse approach on a one-way segment.
