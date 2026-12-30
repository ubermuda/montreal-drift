# Îlot Viau · MTL-80

[Start on Saint-Clément](https://montreal-drift.pages.dev/?x=2695.51&z=-6391.67&heading=1.137) · [Start on Viau](https://montreal-drift.pages.dev/?x=2641.437&z=-6512.679&heading=-2.005)

![Block and its inner lane](above.jpg)

[Saint-Clément duplexes](plex.jpg) · [Bō](bo.jpg) · [Viau](viau-street.jpg) · [de Rouen](rouen.jpg) · [Ontario Est](ontario.jpg) · Driving views on [Viau](viau.jpg) and [Saint-Clément](clement.jpg)

## Scope

The four game street centrelines meet at de Rouen / Saint-Clément (2486.9, −6488.5), de Rouen / Viau (2521.2, −6568.1), Ontario / Viau (2798.6, −6439.9) and Ontario / Saint-Clément (2762.7, −6360.6). The [schedule](../../src/city/viau-sites.json) identifies 43 exterior footprints inside that polygon. One building may occupy several rings. The same IDs appear under Footprints in the Compendium. Search for MTL-80.

Each tile reuses the collision ring and mapped height of each matching shell. The signature ignores the starting corner and winding. A missing match leaves the ordinary building in place. One mesh per affected tile draws the block, with 28,822 triangles across all three. Original street surfaces, approaches beyond the stairs and Place Robert-Burns are separate from this building pass.

## Evidence and uncertainty

- [Map data and licences](../../public/city/LICENSE.md). © OpenStreetMap contributors (ODbL), Ville de Montréal (CC BY 4.0) and Natural Resources Canada. The game provides outlines, height estimates, address samples, street alignment and [terrain](../../tools/map/README.md). A sample address does not fix a door position.
- [Bō project sheet](https://www.pmea.ca/images/stories/documents/Bo.Fiche.pdf) at 2155 Saint-Clément. The four levels, pale curved upper trim, red masonry, broad panes and dark balcony rails follow the proposal. The elevation is an interpretation of the published project.
- [4920 de Rouen listing](https://habibtouma.com/en/our-properties/montreal-mercier-hochelaga-maisonneuve/4920-rue-de-rouen/19865588). Three-storey brick frontage with metal-framed centre. The related projecting bays along de Rouen and Viau use the same visual vocabulary by inference.
- [Saint-Clément address inventory](https://ubeestimate.com/en/municipalities/montreal/streets/rue-saint-clement) identifies duplexes including 2033–2035. The cornices and balcony layout are estimated. [2100–2170 Viau](https://www.doormath.ca/en/properties/403769/multiplex) supports the apartment use. [4941 Ontario Est](https://www.openhouseqc.com/proprietes/4941-rue-ontario-est-montreal-mercier-hochelaga-maisonneuve-1813685) supports residential use there. These records do not establish façade details or current occupancy.
- All opening positions, bay counts, colours, lights, roof equipment, railings and stairs are artistic estimates. Three small lane structures use service doors. Their use is unverified. No photo textures, tenant signs or inferred credits.

## Approaches and checks

Forty private stoops meet the sampled ground at the toe of the flight. The steps have an estimated 155 mm rise, 300 mm tread and a 780 mm landing. The three lane doors meet grade. Foundations extend below low corners. Private steps use collision walls like the [plex approaches](../../src/city/plex-approaches.js). Steps release their bodies and geometry when the tile unloads.

Run the production site builder and preview locally with the existing outer tiles available. Use the query strings above on the root page. Review both driving directions along each boundary street. For an offline geometry check set VIAU_TILES to a read-only directory containing outer/10_25.tile, outer/10_26.tile and outer/11_25.tile.

```sh
VIAU_TILES="$VIAU_TILES" node --test test/viau-block.test.js
npm test
npm run build
```

Before replacing an individual building in the future, remove its schedule entry and update coverage tests in the same change so the custom model has exclusive ownership.
