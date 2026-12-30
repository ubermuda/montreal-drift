# Saint-Denis pilot signs · MTL-51

The 2026-12-30 UTC extract covers a 150 m buffer around the mapped secondary carriageways of Rue Saint-Denis. Flat cuts at Sherbrooke Est and Jean-Talon Est use traffic junctions 16720 and 11924 and the local road tangents. Counts refer to individual panels on the street and surrounding corners in that strip.

| Type | Recorded | Drawn | Unplaced |
|---|---:|---:|---:|
| Toponyme NR-U | 272 | 144 | 128 |
| Vehicle ARRÊT | 148 | 46 | 102 |
| Total | 420 | 190 | 230 |

## Evidence

- Ville de Montréal, [Panneaux de signalisation](https://donnees.montreal.ca/dataset/panneaux-de-signalisation), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Resource 1f610cd7-c85d-46d8-9c98-86e3f550ee4c, modified 2026-12-30 00:09 UTC. The two DataStore searches TOPONYME and ARRET returned 26,495 and 23,492 records before clipping. Keep Réel and codes NR-U, RA-A, RA-A-3, RA-A-4 and RA-A-1O. Exclude cycle-only signs, warnings and stop-line arrows. This is a dated inventory subset, with no guarantee of current physical condition or completeness.
- The panel record supplies PANNEAU_ID_PAN, POTEAU_ID_POT, pole version, support type, POSITION_POP, TOPONYME_PAN and the projected pole location. The date field is DATE_EXECUTION_ACT when available. No separate pole-table join. Map metres use X − 299232 and 5040150 − Y. A shared pole gets one stylized support. A signal support is represented by a simple mast without another lamp or signal.
- [Map sources](../public/city/LICENSE.md) include © OpenStreetMap contributors under ODbL. The derived snapshot retains that licence. Full street labels use the matching map generic and directional qualifier. The [Saint-Denis plate photo](https://www.mtlblog.com/montreal/bike-lane-through-the-plateaumontroyal-has-business-owners-threatening-to-sue-montreal) informed the white field and dark lettering. Original canvas text and geometry approximate the look. Dimensions, stacking, colours, font and face bearings are estimates. No photographic textures or logos.
- The [cycling network](cycle-network.md) and [BIXI](bixi.md) snapshots supply clearance checks. The importer rejects supports within 2 m of a REV, protected route or path line, 10 m of a dock centre, 1.25 m of a wall or inside a footprint, and near existing props and parked cars. It requires a sidewalk triangle without road overlap. Cycle lines often follow street centres, so physical track edges remain uncertain. Supports are visual only, with no added collision, signal phase or traffic rule.

## Bearings and review

The plate axis follows a local tangent of the matching named road at a junction within 24 m. Reject conflicting tangents. Both sides read left to right. For stops require exactly one incoming approach with the pole 2–19 m upstream and 1–6 m right of its outer lane. Reject signal poles, nearby mapped lights and approaches along Saint-Denis itself. The normal faces upstream. The tests verify these bearings against the traffic network. There is no municipal face azimuth in these records.

![Mont-Royal Est from Saint-Denis, pole 36726](mtl51-plate.jpg)
![ARRÊT on Henri-Julien at Gilford, panel 1980724](mtl51-stop.jpg)

## Refresh

From the repository root, with an empty ignored data/pilot-signs cache and a complete local outer tile directory, run

```sh
python3 tools/fetch-pilot-signs.py
node tools/pilot-signs.mjs /path/to/city/outer
node --test test/pilot-signs.test.js
```

A newer source can change the results. Review differences and update snapshot dates, evidence and test counts together. The scripts only read existing map data. The game and Compendium use the same bundled snapshot. The named loadPilotRows export returns sign:<panel ID> rows including absent panels and their reasons. The scene adds one disposable texture, material and mesh per occupied tile and can load without the data chunk.
