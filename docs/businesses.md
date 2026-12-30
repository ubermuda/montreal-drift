# Businesses and storefronts

A **building** supplies walls and collisions. A **branch** identifies a tenant at a location. A **storefront** puts a fictional sign on a specific wall. One building can house several tenants, and one corner shop can face two streets.

## Find the record first

Open the [Compendium](https://montreal-drift.pages.dev/compendium) and search Storefronts by public name, address and spelling variants. Check source links, unit, floor and neighbours.

To check local changes, run `npm ci` then `npm run dev` from the repository root. Visit `/compendium` on the printed local URL. Leave the server running and open a **second terminal** at the repository root for this read-only lookup of the raw snapshot.

```sh
node --input-type=module <<'JS'
import { loadStores } from './src/city/store-inventory.js'
for (const { id, tenant, address, sources } of await loadStores()) {
  if (/6800 Boulevard Monk|5599 rue Laurendeau/i.test(address))
    console.log(id, tenant, address, sources)
}
JS
```

Check a dated public listing or branch locator against the map. Record source URLs, record IDs, dates and uncertainty. Keep owner and contact details out. Follow the [inventory licences and attribution](store-inventory.md#sources-and-reuse) for OpenStreetMap (ODbL) and Ville de Montréal (CC BY 4.0).

## Change the right record

- **Add.** Look for `store:osm:<type>:<id>`, `store:mtl:<premise ID>` or `store:food:<business_id>` before adding a shop. For missing coverage, trace [the import](../tools/store_inventory.py) and [refresh steps](store-inventory.md#refresh). Keep raw downloads outside Git. The importer prefers OSM, then municipal premises, then food records. Check the new row and its alternate keys in `provenance`.
- **Correct.** Keep the source ID through spelling or coordinate fixes. Check units and floors before combining duplicates. Preserve both sources for a confirmed match. A shared address or nearby pin alone proves little.
- **Move.** Verify both addresses and whether the source ID followed the tenant. Check every reference to the old ID, remove the old sign and remeasure the new entrance. A municipal premises ID can stay behind for the next tenant.
- **Close or replace.** Check newer evidence before acting on a missing listing. Document the change, remove obsolete signage and active destinations, and test fallback search. Preserve source history where a stale snapshot still returns the tenant.

**Banks have a separate correction path.** Check the exclusions and source matches in [the bank generator](../tools/bank_index.py), rebuild the bank index and check [Compendium joins](../src/city/bank-rows.js) and [GPS fallback](../src/city/gps-banks.js). Refreshing the business snapshot alone leaves the packaged bank index unchanged.

**5599 rue Laurendeau.** The snapshot still lists a caisse. [Evidence for Centre Hortense-Duclos](banks.md#excluded-address) explains why the bank index excludes the branch and an unconfirmed indoor ATM. [Compendium](../src/city/bank-rows.js) keeps the former tenant under its original ID. [GPS tests](../test/gps-banks.test.js) cover the missing-index case too.

## Check search coverage

GPS loads selected categories on demand. A Compendium record alone guarantees neither a GPS result nor a sign. Keep independent shops under their public names. Leave unknown brands blank. Check aliases in the category classifier and [GPS search](../src/city/gps-business.js). Test both matches and near misses, like Metro groceries and métro stations. A separately mapped ATM can share a branch address. A branch's `atm=yes` alone creates no separate destination.

After changing inputs, rebuild affected indexes from the root. Review changed IDs, sources, counts and nearby duplicates before committing generated files. Never edit `public/city/` or rebuild the map.

| Coverage | Refresh |
| --- | --- |
| [Groceries and dépanneurs](groceries.md) | `node tools/grocery-index.mjs` |
| [A&W and Second Cup](../src/city/cafe-rows.js) | `node tools/cafe-index.mjs` |
| [Fuel](fuel/README.md) | `node tools/fuel-search.mjs` |
| [Banks, caisses and ATMs](banks.md#refresh) | Follow the linked Python command with a local Montréal PBF |

## Add a visible frontage

1. [Inspect actual street-level photos](../CONTRIBUTING.md#review-every-requested-frontage) before modelling. Record viewpoint, link, review date, image date if available and estimates. Ask for missing views. Keep indoor counters, upper floors and uncertain doors off exterior walls. Never turn reference photos into textures.
2. Match the entrance to a measured wall using [entrance evidence](store-inventory.md#entrance-evidence). A centroid cannot locate a door. Check the wall's tile, centre, facing, usable width and lintel. [The renderer](../src/city/stores.js) skips faces that fail `fitsStorefront`.
3. For **Procedural** storefronts generated from templates, check [the sign list](../src/city/procedural-storefronts.js) and existing [grocery](grocery-frontages.md), [café](cafe-frontages.md) and [bank](bank-frontages.md) entries by ID. For **Modelled** storefronts drawn by hand, check [custom stores](stores.md) and the [building guide](../CONTRIBUTING.md#a-building). Keep public names in search. Use original parody names in plain lettering without real logos.

**6800 Boulevard Monk.** The [branch references](bank-frontages.md) tie Banque Nationale to OSM node `3013603653`. The [bank display](../src/city/bank-frontages.js) reuses `store:osm:node:3013603653` so it replaces the generic sign once. Look for **Banque Matinale** in the game. Display width and terminal position are estimates.

## Verify and submit

Search the Compendium by ID and public name. Check GPS by supported brand and category, route to the correct branch and test with the optional index unavailable. Add a regression test for the changed match or exclusion. Run `npm test` and `npm run build`.

For visible changes, drive past both ways. Check [grade and access](../CONTRIBUTING.md#include-the-topography-of-every-site), collisions, clipping and duplicate signs. Compare street and overhead views with the references. Show pictures before opening a [one-site pull request](../CONTRIBUTING.md#checks-and-a-pull-request). Include evidence, estimates and checks.
