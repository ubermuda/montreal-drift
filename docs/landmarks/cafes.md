# Chain locations in the Compendium and GPS

The offline directory covers A&W and Second Cup records identified in the
[store inventory](../store-inventory.md). It uses the same map coordinates
and stable IDs as the Compendium. The inventory combines © OpenStreetMap
contributors (ODbL) with Ville de Montréal commercial occupancy and food
establishment data (CC BY 4.0). Each entry retains its source URLs.

The [Second Cup Québec directory](https://secondcup.com/trouver-un-cafe/quebec/)
and individual [A&W listings](https://web.aw.ca/fr/locations) provided
additional address evidence. The McGill café uses the municipal point for
the same building at 1205 Avenue du Docteur-Penfield. Its actual counter
location is unknown. The playable area includes the Longueuil métro terminus.
Locations may be historical. Presence indicates a matching game storefront,
and a directory record alone cannot establish that a store is currently open.

## Updating the directory

1. Refresh the store inventory. Review the groups in
   [cafe-links.json](../../src/city/cafe-links.json). Each row gives the
   preferred ID, alternate IDs, optional address override, source URL and
   optional area override. Empty fields inherit the inventory values.
2. Review shared addresses individually. Two tenants can share a mall pin.
   A restaurant can also share a site with an independently mapped gas
   station. Matching is by reviewed IDs, never an automatic radius.
3. Run `node tools/cafe-index.mjs` to write the compact GPS snapshot.
   Check the diff and run `node --test test/cafe-index.test.js`. The GPS
   consumer receives only ID, display name, brand, kind, address, area and
   coordinates. The Compendium retains alternate addresses and source IDs.
4. Verify the Compendium using the brand and a secondary ID. Only explicitly
   linked façades count as visible. The renderer owns the fictional signs.
