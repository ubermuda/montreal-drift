# Station exteriors

Use the building picker in `/preview.html`. The station catalogue contains 68 STM and 23 REM records. Interchanges are indexed by operator. The eight earlier hand-built pavilions still live in `buildings/`. Their catalogue records use `contribution` for the first pavilion.

Each site is an exterior or part of a complex. The model origin is `x,z` in the game's coordinate system. Outlines and door centres use local metres. A door entry is `[x, z, outwardX, outwardZ, width]` and represents a bank of doors or stair access. Use `?building=station-angrignon&entrance=2` for a specific street view. Drag sideways to look past street furniture. The upper hall at Kirkland shares the adjacent entrance.

| Site mode | City behaviour |
| --- | --- |
| replace | Match the original tile geometry against `blocks` if present, otherwise `outlines`. Keep existing collision walls. |
| inset | Fit an entrance to an existing building. Keep the building and its collisions. |
| addition | Draw a freestanding structure and add its outline to the collision system. |
| isolated | Preview on a flat ground plane outside the driving map. |

The inventory uses [STM](https://www.stm.info/horaires-et-trajets/metro) and [REM](https://rem.info/fr/stations) station pages, the game map and map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. Station records include source and reference links. Node IDs, where present, identify mapped access points. Nearby doors can be grouped, and some missing or indirect street accesses were placed by hand. Heights, façade details, signs and door positions are approximations. Integrated entrances use the nearest suitable wall. Interiors and underground passageways are outside the exterior models.

Run `node --test test/transit.test.js` for network coverage, geometry and collision checks. Run `npm run check` for the standalone contributions.
