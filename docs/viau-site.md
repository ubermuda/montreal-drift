# Place Robert-Burns and the approaches to Ruelle turquoise

[The City of Montréal](https://montreal.ca/lieux/place-robert-burns) locates the square in parc Antenne Longue-Pointe between Viau and Saint-Clément. The [Alliance ruelles bleues-vertes study, pp. 31–32](https://static1.squarespace.com/static/6571e6469c96ac0fac63af1b/t/65f0c8f13cff0432ca1256bd/1710278904766/RapportRBV.pdf#page=31) describes a vehicle entrance on Saint-Clément and pedestrian access to the park. Two mapped blocks close the vehicle route by the square. The existing Ruelle turquoise street geometry and asphalt and gravel finishes stay in place.

![Square from above, bench arc, memorial and lane barriers](viau-site/square-review.jpg)
![Viau path, Saint-Clément path, stair connections and de Rouen crossing](viau-site/street-review.jpg)

These in-game views include the companion MTL-80 building models during joint testing. Their walls, landings, steps and handrails belong to the building change. The site overlay owns the paving from the bottom of the steps, crossings and outdoor fixtures.

## Approach survey

| Street intersections | World x, z in metres | Existing terrain height |
| --- | --- | --- |
| de Rouen and Viau | 2521.23, −6568.15 | 13.00 m |
| Viau and Ontario Est | 2798.63, −6439.89 | 11.26 m |
| Ontario Est and Saint-Clément | 2762.69, −6360.65 | 11.24 m |
| Saint-Clément and de Rouen | 2486.93, −6488.46 | 13.00 m |

The existing 50 m terrain grid gives about 12.80 m by the benches, 12.76 m at the lane barriers and 11.64 m on the approach from Saint-Clément. The game cuts the paving triangles along the same grade changes used by the car. The 8 mm render offset keeps finishes visible. The two mapped lowered kerbs and the unmarked alley crossing remain flush. No separate outdoor stair, ramp or retaining wall was identified on the public paths. This grid cannot resolve road crowns, drainage, small kerb heights or every private yard level. Those remain uncertain. Private fences and proposed rain gardens were not placed without current positions.

## Geometry and estimates

[Layout data](../src/city/viau-layout.js) derived from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), using the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/) dated 26 December 2026. Projected to EPSG 2950 with the game origin, checked 30 December 2026. Coordinate precision serves geometry joins and does not imply survey accuracy.

- Paving stones follow way 1039739034. Concrete paths use 1039739029, 1039739033, 1039739035 and estimated concrete on 1173358058–61. The cycleway 1039739031 already has a municipal track in game. Its mapped 4 m corridor is excluded from the walks.
- Sidewalks and corner links follow ways 1039739036, 1066991113–14, 1193447019–20, 1193555440, 1193664898–99, 1193664904 and 1193664906. Estimated widths are 1.84 m for the main walks and 1.44 m for the short park links. The union is clipped at the five tile boundaries.
- Of 43 model entrances, three meet the lane, ten meet a walk directly and 30 use estimated 1.2 m wide links along the model door normals to the walk. These links follow the model landings and are not independently surveyed private paths.
- Ten crossing ways and 20 fixture nodes keep their OSM IDs. Stripe widths, crossing end offsets, tactile patterns, furniture shape, orientation and colours are estimates. The two tactile treatments follow the Viau/de Rouen kerb tag and the pedestrian crossing tag at Saint-Clément. The latter pad location on the park side is an estimate. Information boards and the memorial plaque use abstract relief. The existing trees, cycle tracks, hydrants and traffic signals are reused. The lamp uses the existing street-light model and collision system.

## Checks

In a combined game session with the outer tiles, drove a scripted player collision probe at 24 km/h in both directions on all four street centrelines, the Saint-Clément access and the long lane. All twelve passes cleared. Tested the park barrier separately in both directions. The marked crossings and alley mouth exclude generated parking and snow ridges. Direction reversals are for clearance testing only.

Run `node --test test/viau-site.test.js` for tile joins, terrain, clearances, collision registration and unloading at three map scales. No extra map requests are needed. These outer tiles still depend on the usual map cache or tile host.
