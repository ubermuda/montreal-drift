# Grocery destinations · MTL-70

In the [Compendium](../compendium.html), select Storefronts and search for Métro, IGA, Provigo, dépanneur, convenience store, épicerie, supermarket or fruiterie. Accents and case are optional. Exact banner searches in Storefronts return the preferred destination for each branch. Global searches keep other matches such as transit stations after the grocery results. A direct source ID still opens the underlying record.

![Compendium showing IGA results](groceries-iga.jpg)

## December 2026 coverage

The packaged index has 2,405 destinations inside playable tiles. It includes 413 supermarkets, 1,441 dépanneurs, 454 grocers and 97 fruiteries. Of the dépanneurs, 1,084 lack an identified banner. An empty brand does not establish ownership or independence. 197 destinations lack a street address.

| Selected banner | Locations |
| --- | ---: |
| IGA including Extra | 42 |
| Metro including Plus | 35 |
| Provigo | 9 |
| Maxi | 40 |
| Super C | 18 |
| Couche-Tard | 192 |
| Boni-Soir | 33 |
| Provi-Soir | 31 |

These are classified public records. Current occupancy, the precise entrance and whether the store has a model are separate questions. The inventory misses unnamed shops and some independent businesses. OSM pins and building centres are approximate destinations. Retain existing terrain and route to a safe nearby road. Never copy public names or logos onto game signs.

## Sources and decisions

This is a filtered derivative of the [business snapshot](store-inventory.md), with its IDs and licence requirements. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0, base 2026-12-30. Ville de Montréal, [Locaux commerciaux](https://donnees.montreal.ca/dataset/locaux-commerciaux) dated 2025-12-15 and [Établissements alimentaires](https://donnees.montreal.ca/dataset/etablissements-alimentaires) dated 2026-12-28, CC BY 4.0. The combined database is distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The [classification rules](../src/city/grocery-classification.js) check the source category, then the public name and banner. A municipal food permit alone is weak evidence. For instance, an in-store sushi counter, a pharmacy and a station kiosk can all have food permits. The filter excludes fuel-only records. A separately mapped convenience shop at a gas station can qualify.

The index prefers OSM, then commercial premises, then permits. It links 716 secondary records to preferred IDs. Cross-source matching uses normalized names within 18 m, or within 65 m with the same civic number. It also checks matching street addresses and categories within 35 m. The supermarket comparisons allow larger sites, up to 200 m for a common banner and 400 m for the three reviewed chains. Specific operator names have explicit links. Different units in shopping centres, old tenant names and imprecise coordinates can still create missed or incorrect matches. Recheck these decisions on refresh.

- [Maxi at 50 Mont-Royal Ouest](https://www.openstreetmap.org/node/6923703130) and the food register agree. Exclude the older Provigo premise from grocery destinations. At 3824 Décarie both municipal lists refer to Marché Dunn. Use that public name and omit the disputed Metro banner.
- The [Salaberry store in Montréal](https://www.iga.ca/stores/0527-marche-richard-tellier-salaberry-inc-) is at 2820. The [Dollard-des-Ormeaux store](https://www.iga.ca/stores/0517-supermarche-d-d-o) is at 11800. A similar label on the two map points had obscured this distinction.
- The [IGA on de Contrecoeur](https://www.iga.ca/stores/2679-iga-extra-sobeys-capital-inc-contrecoeur) uses the food register ID and [Metro Plus Côte-Vertu](https://www.metro.ca/trouver-une-epicerie/168) uses the premises ID. For [Beaconsfield](https://www.metro.ca/en/find-a-grocery/183), the store lists 50 Saint-Charles, suite 17. The commercial survey uses the mall address. Individual source links for reviewed addresses are included with the records. The branch pages were checked on 2026-12-30 UTC.

## Integration and refresh

Use `await loadGroceries()` from [grocery-index.js](../src/city/grocery-index.js) on demand. It reads the local gzip asset once, returns an empty array on failure and permits a retry. It has no import of the full business inventory. Each entry contains `{id,name,brand,kind,address,area,x,z}`. Map coordinates are unscaled metres. The public name comes from the tenant. Kind is one of `supermarket`, `depanneur`, `grocer` or `fruiterie`.

Join the ID to `loadStores()` for provenance and estimated classification. Preferred rows have `groceryKind`, `groceryBrand` and `groceryTerms`. Related records keep their IDs and point to the preferred row through `groceryDuplicateOf`. Superseded and disputed source labels remain available for research. No contact or account information is required.

After refreshing the underlying snapshot, check changed tenants, moved pins, disputed addresses and duplicate links. Regenerate the compact file and review count changes before updating the tests.

```sh
node tools/grocery-index.mjs
node --test test/groceries.test.js test/store-inventory.test.js test/registry-ui.test.js
npm test
npm run build
```
