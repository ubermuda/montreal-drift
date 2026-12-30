# Rue Panet, Sainte-Catherine Est to René-Lévesque Est

| From Sainte-Catherine | From René-Lévesque |
|---|---|
| ![Park edge and stop line](panet/south.jpg) | ![Curbs and approaches](panet/north.jpg) |
| ![Sainte-Rose crossing](panet/rose.jpg) | ![Panet from above](panet/above.jpg) |

Street-only review on the original buildings. The companion façades and stoops were also checked together with this street in a local preview. The game retains the mapped one-way routing. Reverse driving is a clearance check.

## Grade and access

[NRCan HRDEM, CMM 2023, 1 m DTM](https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/QC-600023_52_CMM_2023-1m-dtm.tif), Natural Resources Canada, [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). The [profile](../src/city/panet-grade.js) follows the street every 20 m from game (1285.5, −2075.9) toward René-Lévesque. Bare earth drops from 11.99 m to 10.47 m at 220 m, rising to 10.59 m at 240 m. Relative heights are anchored to existing terrain at 120 m and feathered into the adjoining streets. This is a terrain estimate, with no independent curb survey. The terrain mesh, props and car share that profile.

Estimated 45 mm crown, 135 mm curb rise, 450 mm traversable bevel, lowered crossings at each end, Sainte-Rose and the lane mouth near 160 m. No separate bridge or retaining structure identified. Concrete links follow 25 Panet-facing model landings plus two Sainte-Catherine shop thresholds. The park-side shop walk angles around a tree. The school steps reach the sidewalk. The church and bell tower front de la Visitation outside these walks. Landing positions match game geometry. Private routes, widths, joint spacing and materials are estimates.

## Evidence and limits

[Layout](../src/city/panet-layout.js) derived from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), [local extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-73.556,45.517,-73.551,45.521) checked 30 December 2026. Projected to EPSG:2950, origin (299232, 5040149), then rounded to decimetres along Panet and across toward the park.

- [Panet](https://www.openstreetmap.org/way/416435815), unmarked Sainte-Catherine crossings 1243297463–66, Sainte-Rose [zebra](https://www.openstreetmap.org/way/1243347345), opposite [footpath](https://www.openstreetmap.org/way/197262976), [service lane](https://www.openstreetmap.org/way/1516688802) and René-Lévesque signal crossings 1243305296–98. Tactile strips approximate the flush corners. Paint extents, stop pole offset from the traffic node and sign faces are schematic.
- [Ville de Montréal](https://montreal.ca/lieux/parc-de-lespoir) and [project photographs](https://int.design/fr/projet/reamenagement-du-parc-de-lrsquoespoir) inform the Parc de l’Espoir street edge. Seven bed outlines and mapped fixture IDs appear in the layout. Bench dimensions and direction, rack shape, drinking fountain, charger, bins, tree silhouettes and lamp styles are approximations. The street model covers the apron only. Existing tree instances, signals and sidewalks are reused.

Run `node --test test/panet.test.js` for the profile, open walks, fixture collisions and both 224 m drives on the shipped tiles. No new runtime downloads.
