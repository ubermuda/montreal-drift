# Montréal storefronts

Storefronts dress existing walls. The map owns footprints, slopes, curb lines and collisions. The game adds shallow relief, original lettering, glass, display goods, lamps and reflected light. These are interpretations of the shops at the mapped locations. Photos are references only.

![Street views of the eleven faces](stores-street.jpg)

[See the approaches from above](stores-above.jpg)

## Identify a shop

The stable ID is the historical `brand` key in [stores.json](../public/city/stores.json). Keep it even when a tenant or joke changes. Import `STOREFRONTS` from [brands.js](../src/city/brands.js) for a plain array of `{ id, name, address, category, x, z, turn, spill }`. Positions are primary wall centres in unscaled map metres, **not car spawns**. The outward normal is `(cos(turn), -sin(turn))`. A secondary face belongs to the same ID.

The [placement file](../tools/map/areas/central.stores.json) supplies the street and pin. Compare against the game's GPS points and a branch listing. Street numbers below are on Sainte-Catherine Ouest unless marked Peel. Reference photos span different years, particularly the [January 2021 street survey](https://retail-insider.com/mall-tours/2021/03/retail-photo-tour-saint-catherine-street-in-montreal-january-2021/). Dimensions other than fitted wall widths are estimates. No photo, logo or real retailer name belongs on an in-game sign.

| ID and sign | Site and reference | What to preserve and what is inferred |
| --- | --- | --- |
| atchoum · PharmaPire | [1120 Pharmaprix](https://repertoire.cinema.mcc.gouv.qc.ca/organization/9328-3141-quebec-inc-22617/pharmaprix-1937-22617/) · [portal](https://cdn5.localdatacdn.com/qc/montreal/7110328/original/XnVYppsXmV.jpg) | Silver piers, white capitals on a black soffit, three downlights, paired doors and narrow lit panels. The 6 m fitted bay omits the wider display. Threshold estimated. |
| moudugenou · Racines Carrées | [1025 Roots](https://www.roots.com/ca/fr/locations?storeId=123) · [windows](https://s3.eu-central-1.amazonaws.com/uberall-userpics-prod/4438237/medium_OyhQHyZb54.jpg) | Two bays, pine bands and blades, high transoms, right bay entry and a toque. The windows on the 12 m Peel return are extrapolated. |
| cafefrette · Ti Mordons | [1257 Peel Tim Hortons](https://locations.timhortons.ca/fr/qc/montreal/1257-rue-peel) · [2024 street view](https://www.waymarking.com/waymarks/wm19BXA_Tim_Hortons_1257_Peel_Montreal_QC_Canada) | Pale stone, red letters on a grey lintel, left decal, right doors with the address and a neighbouring brass portal. The metal sill is estimated at 5.5 cm and follows the pavement. |
| cinesieste · Ciné Banqueroute | [977 Cinéma Banque Scotia](https://www.cineplex.com/en/theatre/cinema-banque-scotia-montreal) · [Metcalfe](https://retail-insider.com/wp-content/uploads/2021/02/pano-4-ste-catherine--1200x362.jpg) · [blade](https://commons.wikimedia.org/wiki/File:Cinema_Banque_Scotia_Montreal_-_01.jpg) | Raised filmstrip, red spine, triple windows and grilles. The pin is near another café. The sign identifies the corner, the door in the arch is approximate. |
| tricottard · Simonac | [977 Simons](https://www.simons.ca/fr/magasins/nos-magasins/quebec/montreal-centre-ville--a13199) · [portal](https://retail-insider.com/wp-content/uploads/2021/02/Simons-ste-catherine--1200x900.jpg) | The other 30 m frontage at 977. Stone piers, glazed arches, green banners, tall right portal. Stepped panes suggest curved glass. Door count estimated. |
| grosbobo · Jean Tousse | [980 Jean Coutu](https://www.jeancoutu.com/localisateur-succursale/montreal-980-rue-sainte-catherine-ouest-h3b-1e5/250/) · [corner](https://retailinsider.b-cdn.net/wp-content/uploads/2021/02/sqdc-ste-catherine--1536x1152.jpg) | Four panes, red letters, green blade and bronze arch compressed into 8.52 m. The narrower Metcalfe arches have estimated spacing. |
| essouffles · Sports Expirés | [930 Sports Experts](https://www.sportsexperts.ca/fr-CA/magasins/s-sports-experts-ste-catherine/534) · [Mansfield](https://retail-insider.com/wp-content/uploads/2021/02/pano-5-ste-catherine--1200x410.jpg) | Reflective glass, dark frames, two tall blades and lightboxes at the junction. Two flat walls stand in for the clipped corner. Entry shifted onto the primary wall. |
| piedsgauches · Pied Barré | [900 Foot Locker](https://stores.footlocker.ca/en/qc/montreal/900-st.-catherine-street-99196.html) · [map point](https://www.openstreetmap.org/node/11075707276) · [photo listing](https://www.yellowpages.ca/bus/Quebec/Montreal/Foot-Locker/100776950.html) | Lower confidence. The indexed photo description supports pale masonry, red lettering and paired displays. The original image was unavailable for inspection. Central entry, dark frames, shelves and sill are estimates. |

## Contribute a storefront

1. Pick one site. Record its ID, branch address, photo links, date, uncertain details and all approaches here. For a new placement propose an unused ID, coordinates and street faces in the placement file and coordinate its fitted wall with the map maintainer. The renderer needs a mapped face. Leave generated files and tiles alone.
2. Add the metadata to `brands.js`. Match the primary face exactly. Choose an invented name with a local joke. Check every character with `spell` in [puffy.js](../src/city/puffy.js). Use original strokes for missing letters.
3. Add a named function to [storestyles.js](../src/city/storestyles.js) and register it in `FRONTS`. It receives a [wall drawing helper](../src/city/shopfront.js), the joke name and a primary-face flag. Use metres from the wall centre, right as seen from outside. Height starts at the sidewalk. Depth points into the street. Draw window frames, recessed doors, display silhouettes and signs with separate depths. Add lamps at their supports. Use the actual canopy or lintel shape.
4. Keep all faces together under 4,000 triangles per store. Stay inside the fitted width and height, under 40 cm depth below 3 m, and under 2 m depth above. Use deterministic geometry. [stores.js](../src/city/stores.js) lifts vertices and halos to the terrain and batches the entire street in at most three draws. Never add the ground height twice.
5. Follow the [topography checklist](../CONTRIBUTING.md#include-the-topography-of-every-site). These eight use the existing sidewalk slope with flush entries where no rise could be established. If a site has steps or ramps, model its approaches using [stair runs](stairs.md) and matching collision heights.
6. Run `node --test test/stores.test.js`, `npm run check`, `npm test` and `npm run build`. With `npm run dev`, visit `/city.html?scale=1&x=-70&z=50`. Check from the opposite curb and above, drive past each face both ways, and include screenshots and uncertainties in the PR.

## Generated street entrances

![Nine generated storefronts from the street](storefronts-procedural.jpg)

[See the same approaches from above](storefronts-approaches.jpg). The first row shows 350 Émery, 6341 Monk and 407 De Maisonneuve Est. The last row shows 6396, 6525 and 6440 Monk. These are game captures.

The original 55 generated fronts use [reviewed entrance records](../src/city/store-frontages.json) from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Each record links the business and its door, either a named entrance node or the single main or shop entrance of a named building. The [inventory notes](store-inventory.md) describe the snapshot. Trading status may change. We omit two Monk nodes tagged level 1 and a [duty-free shop behind airport screening](https://www.yulexpress.com/wp-content/uploads/2019/03/faq-montreal-trudeau-new-configuration-of-the-sterile-area.pdf).

[The sign list](../src/city/procedural-storefronts.js) pairs each approved ID with the file containing the actual wall. Import PROCEDURAL_STOREFRONT_IDS for presence. Keep this list opt-in. A new inventory pin, street address or building centre alone cannot assign a frontage. Check the entrance level, public access, category, clear width and neighbouring doors first.

The door centre is projected onto the measured wall. Bay widths, thresholds, details and colours are estimates. Signs are invented. Shallow panels follow the existing terrain without changing sidewalks, stairs, ramps, collisions or the road surface. A removed or misaligned wall draws nothing. Outer shops share the availability of their map tiles. No inventory download is needed to drive.

[Grocery entrances](grocery-frontages.md) add 26 reviewed doors to the same ID list. The supermarket headers need 5.22 m of clear wall.

Run the placement test against all 51 affected tiles by pointing STOREFRONT_TILE_ROOT at an existing city directory containing the outer subdirectory. Without that cache, npm test checks the bundled walls and verifies geometry and clearance for every design.
