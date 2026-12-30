# Îlot Viau · MTL-90

[Start on Saint-Clément](https://montreal-drift.pages.dev/?x=2695.51&z=-6391.67&heading=1.137) · [Start on Viau](https://montreal-drift.pages.dev/?x=2641.437&z=-6512.679&heading=-2.005)

![Block and its inner lane](above.jpg)

[Saint-Clément duplexes](plex.jpg) · [Bō](bo.jpg) · [Viau](viau-street.jpg) · [de Rouen](rouen.jpg) · [Ontario Est](ontario.jpg) · Driving views on [Viau](viau.jpg) and [Saint-Clément](clement.jpg)

## Scope

The four game street centrelines meet at de Rouen / Saint-Clément (2486.9, −6488.5), de Rouen / Viau (2521.2, −6568.1), Ontario / Viau (2798.6, −6439.9) and Ontario / Saint-Clément (2762.7, −6360.6). The [schedule](../../src/city/viau-sites.json) identifies 43 exterior footprints inside that polygon. One building may occupy several rings. The same IDs appear under Footprints in the Compendium. Search for MTL-80.

Each tile reuses the collision ring and mapped height of each matching shell. The signature ignores the starting corner and winding. A missing match leaves the ordinary building in place. One mesh per affected tile draws the block, with 29,480 triangles across all three. Original street surfaces, approaches beyond the stairs and Place Robert-Burns are separate from this building pass.

## What changed after reviewing the street

The [frontage survey](survey.md) records the camera positions, observation dates, address samples and remaining uncertainty for the 43 rings. Search for MTL-80 in the Compendium to find the original footprint group. Each component links to its MTL-90 survey entry. The [site notes](../viau-grounds.md) cover paving, grade, courts, the garage cut and the lane.

| Street | Observations used in the model | Game views |
| --- | --- | --- |
| Saint-Clément | The old identical low stoops gave way to separate lower doors and seven open upper flights. Stair direction, turn, paint, porch and cornice vary along the row. | [Paired curves](plex.jpg) · [Diagonal stairs](stairs.jpg) · [White porch](porch.jpg) |
| 2155 Saint-Clément | Bō has a grey base, red brick above, black ribbed bays, balcony stacks, a central ramp and descending garage. The older proposal informed the first pass. Street observations now place the silver cap at the park end. | [Entrance](bo.jpg) · [Garage](garage.jpg) |
| De Rouen and the north court | Red entrance towers flank ribbed silver recesses. Basement windows sit below the broad panes. | [De Rouen](rouen.jpg) · [Court](court.jpg) · [2200 Viau](end.jpg) |
| Viau | Grey brick, vertical metal siding and glazed rails give way to buff and brown apartments with dark hoods and no street balconies. | [Park](park.jpg) · [Charcoal row](viau-street.jpg) · [Buff row](ochre.jpg) |
| Ontario Est and the lane | The charcoal corner returns to red masonry below a black fascia and buff upper storeys. Private patios, secondary doors and rear stairs replace a single generic front balcony. | [Corner](corner.jpg) · [Ontario](ontario.jpg) · [Lane](rear.jpg) |

[Map data and licences](../../public/city/LICENSE.md). © OpenStreetMap contributors (ODbL), Ville de Montréal (CC BY 4.0) and Natural Resources Canada. The game supplies outlines, heights, address samples and terrain. References guide original geometry and colours. All renders here come from the game.

## Approaches and checks

The shell includes 40 primary stepped thresholds, four secondary doors, seven upper flights and three estimated lane entrances. Bō and three Viau entries share a grade datum with the adjacent pedestrian ramps. Estimated primary steps rise 155 mm over 300 mm treads. Private steps have collision walls and release their bodies when the owning tile unloads. The garage apron descends about 1.35 m to a closed door. Hidden access points, exact grades, stair counts and balcony depths remain estimates.

Run the production site builder and preview locally with the existing outer tiles available. Use the query strings above on the root page. Review both driving directions along each boundary street. For an offline geometry check set VIAU_TILES to a read-only directory containing outer/10_25.tile, outer/10_26.tile and outer/11_25.tile.

```sh
VIAU_TILES="$VIAU_TILES" node --test test/viau-block.test.js test/viau-site.test.js
npm test
npm run build
```

Before replacing an individual building in the future, remove its schedule entry and update coverage tests in the same change so the custom model has exclusive ownership.
