# MTL-71 · Saint-Denis, Saint-Laurent, Sainte-Catherine and Côte-des-Neiges

Six street-facing businesses in the [store inventory](store-inventory.md) have a reviewed exterior wall. The real branch names belong to search and inventory. Only **Ah et Woups** and **Seconde Dose** are drawn, in the game's own stroke alphabet. No photographic textures, brand marks or downloaded lettering.

## Branch evidence

Reviewed 2026-12-30 UTC. Each link in the first column is the OSM node behind the stable `store:osm:node:<number>` ID. These six records also include a [Ville de Montréal commercial-premises record](https://donnees.montreal.ca/dataset/locaux-commerciaux) (CC BY 4.0). The [map licence](../public/city/LICENSE.md) covers the OpenStreetMap-derived walls and positions. Inventory snapshot 2026-12-30 03:11 UTC. A directory entry establishes a published address, without guaranteeing current operation.

| Node | Branch listing | Street evidence and interpretation |
| --- | --- | --- |
| [1564517503](https://www.openstreetmap.org/node/1564517503) | [A&W, 4501 Saint-Denis](https://web.aw.ca/en/locations/5534/montral/st-denis-mtl) | [Urban restaurant reference](https://www.multivu.com/players/English/8038051-a-w-franchise/) at Mont-Royal and Saint-Denis. Wide glass frontage, brick piers and warm lighting. Only the Saint-Denis wall is dressed. |
| [1573441884](https://www.openstreetmap.org/node/1573441884) | [A&W, 3780 Saint-Laurent](https://web.aw.ca/en/locations/5268/montral/st-laurent-montreal) | [Neighbouring retail row](https://www.loopnet.ca/Listing/3774-3776-Boul-Saint-Laurent-Montreal-QC/25463650/) shows dark cladding on the restaurant. |
| [3744335923](https://www.openstreetmap.org/node/3744335923) | [A&W, 330 Sainte-Catherine Est](https://web.aw.ca/fr/locations/5538/montral/328-ste-cath) | [328–330 retail listing](https://www.cushmanwakefield.com/fr-ca/canada/properties/for-lease/retail/qc/montreal/328330-rue-saintecatherine-est-2-3/s121696997s121697010-l) shows a narrow orange street front. The leasing offer makes ongoing occupancy uncertain. This depicts the inventory snapshot. |
| [425718548](https://www.openstreetmap.org/node/425718548) | [Second Cup, 1551 Saint-Denis](https://secondcup.com/location/1551-st-denis/) | [Quartier Latin business directory](https://quartierlatin.ca/en/commerces/cafe-second-cup/) shows dark fascia and a broad glazed shop under stone. |
| [4293457609](https://www.openstreetmap.org/node/4293457609) | [Second Cup, 3801 Saint-Laurent](https://secondcup.com/location/3801-boul-saint-laurent/) | [Street photograph](https://www.pagesjaunes.ca/bus/Quebec/Montreal/Second-Cup-Cafe/6250001.html) shows brick, a black fascia and broad glazing at Roy. Only the boulevard side is used. |
| [2501227166](https://www.openstreetmap.org/node/2501227166) | [Second Cup, 5206 Côte-des-Neiges](https://secondcup.com/en/location/5206-cotes-des-neiges/) | [Street photograph](https://www.pagesjaunes.ca/bus/Quebec/Montreal/Second-Cup-Cafe/2846623.html) shows brown and gold over glazed doors. |

## Placement and checks

The tile geometry supplies the wall plane and orientation. Store centres are within 5 m of their inventory pins. Widths, door offsets, colours, trim, lights, menu boards, food displays and awnings are artistic estimates. The code checks the entire span against an exposed wall at least 4.02 m tall. If hidden or stale, it draws nothing there. No mall, airport, campus, upper-floor or interior counters are inferred from nearby walls.

The six façades share the existing tile batch and terrain lift, with no additional collision bodies or changes to pavement. Door bases follow the current ground. No stairs, patios or ramps are inferred. The relief projects at most 40 cm below 3 m and 50 cm above. Existing snowbanks, trees, signals and lamps can obscure the displays from some directions.

The renderer exports CAFE_FRONTAGES and CAFE_FRONTAGE_IDS from [cafe-frontages.js](../src/city/cafe-frontages.js). The inventory and GPS layers retain the real names and canonical IDs. No second tenant or entrance record is created here.

Run `node --test test/cafe-frontages.test.js test/procedural-storefronts.test.js`. To include the outer Côte-des-Neiges tile, set STOREFRONT_TILE_ROOT to a complete local city directory. The standard checkout checks the five core walls.

## Winter approaches

![4501 Saint-Denis looking toward Mont-Royal](cafes/grill.jpg)
![4501 Saint-Denis sidewalk and cycle track](cafes/grill-above.jpg)
![1551 Saint-Denis near De Maisonneuve](cafes/roast.jpg)
![1551 Saint-Denis sidewalk and adjoining walls](cafes/roast-above.jpg)
![5206 Côte-des-Neiges brown and gold variant](cafes/roast-gold.jpg)
