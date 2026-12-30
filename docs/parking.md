# Parked cars

The city keeps the map's parked cars on local streets. As each tile loads, `src/city/parking.js` filters the prop list once. The renderer and collision system then use the same cars in the same order. Moving traffic has its own rules.

- A 20 m radius around each STM bus stop leaves space for boarding.
- An 18 m radius around each traffic junction keeps corners open.
- Tertiary, secondary, primary, trunk and motorway segments get their mapped half-width plus 6 m, including at the ends. Street lines extend 20 m past tile edges.
- These are gameplay estimates measured from each car's centre before city scaling. A stop can clear both sides of a narrow street. The map has no per-curb parking regulations.

Pass `parkedDensity` to `loadCity(scene, { parkedDensity: 0.5 })` when loading the city. The default of 1 keeps every eligible car. At 0 there are none. Intermediate values take a repeatable sample by position, so revisiting a tile gives the same rows. A change needs a city reload.

## Reproduce the checks

Run `node --test test/parking.test.js`. The Cedar tile keeps all 44 cars. The Sainte-Catherine tile keeps 37 of 71, clearing the 34 cars on the main road. For street views use these paths with `npm run dev`.

- Rue Drolet, `/city.html?x=-2950.8&z=-3726.8&heading=-2.15` (outer tile)
- Avenue Cedar, `/city.html?x=-1438.9&z=413.2&heading=-0.52`
- Sainte-Catherine Ouest, `/city.html?x=-1140&z=1449&heading=-0.69`

![Rows of parked cars on Rue Drolet](parking-drolet.jpg)
![Clear approach to a bus stop on Sainte-Catherine Ouest](parking-bus.jpg)

## Refresh the clearance points

Download the planned GTFS ZIP from [Société de transport de Montréal](https://www.stm.info/a-propos/documents-donnees/donnees-ouvertes) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). With Python and pyproj installed, run `python3 tools/parking.py /path/to/gtfs_stm.zip`. It writes only `src/city/parking.json`. Review the counts and rerun the tests after a refresh.

Feed `20261111085000_27J` provides 8,569 distinct points served by bus trips (route type 3). The script projects their coordinates to EPSG:2950 relative to the map origin, reverses northing for game z, and rounds to decimetres. It also extracts 20,813 distinct junction coordinates from the [existing map](../public/city/LICENSE.md), © OpenStreetMap contributors (ODbL). The game needs neither the schedule nor a live transit service.
