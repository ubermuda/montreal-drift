# Grocery entrances in Montréal Drift

![Metro Somerled, IGA Henri-Bourassa, Provigo Kirkland, Dépanneur Hong, Dépanneur Mura and Couche-Tard Côte-des-Neiges in game](grocery-frontages.jpg)

[The same six approaches from above](grocery-approaches.jpg). The first row shows **Mets Trop**, **Ici Gros Appétit** and **ProviGros**. The second shows **Dép Hop**, **Dép Murmure** and **Couche Tôt**. The signs use original strokes. Display colours, proportions, fruit crates, bottle racks, glass and lighting are artistic estimates. No photographs or real logos are used.

## Scope and evidence

Reviewed on 2026-12-30. The 26 additions cover four Metro, six IGA, two Provigo, eight independent dépanneurs and six Couche-Tard. The existing **Sept Nuits**, **Provi Tard** and **Super Relâche** doors also get the smaller shop treatment. This is a sample of the [business inventory](store-inventory.md). Other branches remain searchable without a generated sign.

- [Stable IDs and wall coordinates](../src/city/grocery-frontages.js) refer to existing businesses. Real names stay in the Compendium. Each ID links a building, a mapped entrance and a municipal food record. The door data comes from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0, [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/) dated 2026-12-26. Heights and outlines use the [existing city tiles](../public/city/LICENSE.md).
- [Ville de Montréal, Établissements alimentaires](https://donnees.montreal.ca/dataset/etablissements-alimentaires), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), resource 28a4957d-732e-48f9-8adb-0624867d9bb0, 2026-12-28. The Food ID column gives the business_id with status Ouvert. This is a snapshot. An open permit does not guarantee current trading hours or the continued use of a banner.
- Matched a numbered shop entrance to the business address on the same building, except for four single-site matches. Bélanger has a single automatic entrance on the named Metro building. Saint-Joseph has one main entrance. The two Provigo permits identify the banner at the Kirkland and Monkland sites. Kirkland has one shop entrance and Monkland one mapped automatic door. On Millen, only the numbered shop entrance beside the mapped IGA tenant is used. The second door with that number is omitted.
- Excluded the converted Mont-Royal Ouest branch, the unresolved Rachel site and [Carré Lucerne](https://fcr.propertycapsule.com/property/output/document/view/id%3A69003/#page=1), where the upstairs store and ground-floor access require separate review.

## Placement and approach checks

Project the entrance coordinates into EPSG 2950 relative to the rounded central map origin. Project again onto the ground edge of a vertical wall in the owning tile. Gap measures this last projection in metres. It describes agreement between datasets, not survey accuracy. Width is an estimated full span in metres, bounded by the two wall endpoints and nearby doors. The four narrow Villeray corners use only their diagonal faces. The Van Horne panel leaves over 0.8 m to the next mapped door centre.

The street and parking approaches retain the terrain and existing collisions. A flush threshold is an estimate where step heights and ramps could not be established. No freestanding signs, posts, pavement changes or collision bodies were added. Existing trees and posts can obscure a sign from some angles. The renderer checks the visible wall, height and orientation on load and omits a missing wall. Outer tiles still require the corresponding cached or online map data. The storefront code makes no additional network requests.

Checked from street level and above, with passes in both directions. A fixed 7 m offset crosses existing obstacles on some sites. A wider 12 m approach cleared those locations. Run the placement checks described in [stores.md](stores.md) with a complete local tile cache to include every outer wall.

| Inventory tenant | Address | OSM entrance | Food ID | Gap (m) | Width (m) |
| --- | --- | --- | ---: | ---: | ---: |
| Metro | 6645 Avenue Somerled | [11973104024](https://www.openstreetmap.org/node/11973104024) | 132836 | 0.001 | 10 |
| Metro | 1745 Rue Fleury Est | [11973757937](https://www.openstreetmap.org/node/11973757937) | 125683 | 0.004 | 8 |
| Metro | 1550 rue Bélanger | [12223106472](https://www.openstreetmap.org/node/12223106472) | 4568 | 0.003 | 15 |
| Metro | 3600 Boulevard Saint-Joseph Est | [11595906992](https://www.openstreetmap.org/node/11595906992) | 5431 | 0.005 | 4.3 |
| IGA | 3964 Rue Notre-Dame Ouest | [1365625721](https://www.openstreetmap.org/node/1365625721) | 129072 | 0.073 | 12 |
| IGA Extra Famille Duchemin Saint-Laurent | 5600 Boulevard Henri-Bourassa Ouest | [12501966198](https://www.openstreetmap.org/node/12501966198) | 113383 | 0.005 | 16 |
| IGA Marché de l'Île-des- Sœurs | 30 Place du Commerce | [13132032519](https://www.openstreetmap.org/node/13132032519) | 125985 | 0.006 | 14 |
| IGA | 4885 Avenue Van Horne | [10796875013](https://www.openstreetmap.org/node/10796875013) | 17668 | 0.004 | 4.36 |
| IGA | 10760 Avenue Millen | [9594373525](https://www.openstreetmap.org/node/9594373525) | 116589 | 0.002 | 10 |
| IGA Extra Marché Galvin | 3701 Boulevard Saint-Charles | [12487232636](https://www.openstreetmap.org/node/12487232636) | 128348 | 0.001 | 7.8 |
| Provigo | 16900 TransCanada Hwy | [8597092970](https://www.openstreetmap.org/node/8597092970) | 129148 | 0.004 | 14 |
| Provigo | 5595 Avenue de Monkland | [5529388371](https://www.openstreetmap.org/node/5529388371) | 123835 | 0.024 | 4.7 |
| Dépanneur Hong | 1300 Rue Villeray | [9354563721](https://www.openstreetmap.org/node/9354563721) | 119547 | 0.003 | 1.48 |
| Depanneur Beatrice | 1301 Rue Everett | [9354599845](https://www.openstreetmap.org/node/9354599845) | 110383 | 0.008 | 1.45 |
| Dépanneur Mix | 7649 Papineau | [9359668783](https://www.openstreetmap.org/node/9359668783) | 15400 | 0.000 | 1.82 |
| Dépanneur Dino | 7401 Avenue Papineau | [9359831170](https://www.openstreetmap.org/node/9359831170) | 131366 | 0.002 | 1.91 |
| Dépanneur Mura | 5920 Avenue Victoria | [12503261827](https://www.openstreetmap.org/node/12503261827) | 4390 | 0.004 | 5.8 |
| Depanneur A+ | 1553 Rue Villeray | [9362839814](https://www.openstreetmap.org/node/9362839814) | 125904 | 0.005 | 5.4 |
| Dépanneur l'accomodeur | 1451 Rue Jean-Talon Est | [9405434992](https://www.openstreetmap.org/node/9405434992) | 6079 | 0.001 | 5.6 |
| Dépanneur de Lille | 2392 Boulevard Henri-Bourassa Est | [13305245600](https://www.openstreetmap.org/node/13305245600) | 124599 | 0.009 | 6 |
| Couche-Tard | 56 Rue Sainte-Anne | [8701956993](https://www.openstreetmap.org/node/8701956993) | 90041 | 0.000 | 6 |
| Couche-Tard | 270 Rue Elgar | [8566214932](https://www.openstreetmap.org/node/8566214932) | 60256 | 0.007 | 5.6 |
| Couche-Tard | 800 Rue Sauvé Est | [11390838420](https://www.openstreetmap.org/node/11390838420) | 6053 | 0.003 | 6 |
| Couche-Tard | 5405 Chemin de la Côte-des-Neiges | [11883583019](https://www.openstreetmap.org/node/11883583019) | 11409 | 0.003 | 5.7 |
| Couche-Tard | 10288 Avenue Papineau | [10929126658](https://www.openstreetmap.org/node/10929126658) | 117193 | 0.007 | 5.5 |
| Couche-Tard | 4032 Boulevard Saint-Jean | [12500988324](https://www.openstreetmap.org/node/12500988324) | 116535 | 0.000 | 6.4 |
