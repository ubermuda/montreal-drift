# Hospital entrances · MTL-74

One campus, two visible access points. The [visible list](../src/city/hospital-entrances.json) is keyed by hospital and entrance ID. Its coordinates are metres in the local frame of the existing landmark. All door fits, grades and designs are estimates for the game. The artwork uses original lettering, shapes and colours.

| Hospital | Entrance | Evidence |
|---|---|---|
| hospital:51236297 | chum-1000-saint-denis | [CHUM access guide](https://www.chumontreal.qc.ca/patients/se-rendre-au-chum) identifies the plaza. [OSM node 12480831083](https://www.openstreetmap.org/node/12480831083) locates the doors behind the auditorium. Projected into the game and fitted to the wall near (1049, −1158). |
| hospital:51236297 | chum-1001-sanguinet | [Emergency directory](https://www.chumontreal.qc.ca/repertoire/urgence) identifies Pavilion D, ground floor RC20. The [hospital zoning diagram, page 9](https://www.chumontreal.qc.ca/sites/default/files/2026-02/DRH_GUIDE_SERVICES_RESSOURCES_FEV_2026.pdf#page=9) places zone 20 toward Viger on the Sanguinet side. The representative bay near (1117, −1070) is estimated within this frontage. No surveyed door coordinate. |

The distinct public entrance at 1051 Sanguinet is outside this model. Other facilities in the directory do not inherit these signs. The CHUM landmark, adjoining streets, service drive, copper connector and walls use the [existing map](../public/city/LICENSE.md). Entrance geometry is derived in part from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. No photo textures, operator marks or remote assets.

## Terrain and checks

The Sanguinet entrance and its curb are near 13 m in game terrain. The drive from Saint-Denis rises slightly from about 13.7 m to 13.9 m by the covered drop-off. The sill and each jamb follow the sampled grade. Both entrances meet the existing ground directly. The model has no separate stair or ramp flight. The emergency apron clears intersecting procedural props and a short stretch of snowbank before generating collisions. Overhead letters on the existing connector leave over 5 m of clearance. The doors are exterior details on solid walls.

Run `node --test test/hospital-entrances.test.js` for wall alignment, terrain, geometry budget and eight driving passes. Test both directions on Sanguinet, Saint-Denis, the plaza drive and the inner drop-off. The additional mesh shares the landmark's visibility and costs one draw with a locally painted lettering atlas.

| Sanguinet approach | Opposite approach |
|---|---|
| ![Emergency entrance toward the connector](hospital/side.jpg) | ![Emergency entrance returning](hospital/reverse.jpg) |
| **Emergency apron from above** | **Pavilion D** |
| ![Clear snowbank opening](hospital/above.jpg) | ![Emergency doors](hospital/emergency.jpg) |
| **Plaza connector** | **Main entrance** |
| ![Saint-Denis approach](hospital/plaza.jpg) | ![Main doors at the drop-off](hospital/main.jpg) |
