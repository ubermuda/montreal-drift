# Compendium data

Use the [registry guide](registry.md) for starter commands, coverage and reservations. The Compendium combines those records with authored models, evidence and local inventory snapshots. The default load uses only packaged assets.

Choose a site with the [Montréal building-type checklist · Types de bâtiments montréalais](../building-types.md). It covers building forms, tenants, mixed uses, site features and a reproducible coverage audit.

For hospital campuses, shared addresses and visible entrances, see the [hospital site inventory](../hospitals.md).

## In-game appearance

**Modelled** entries have individually designed features, including the Panet and Viau façades, surveyed shopfronts and vehicle models. **Procedural** entries use shared rules, such as standard buildings and shop templates. Both can include estimates. The label describes the selected object, so a modelled shop can occupy a procedural building.

**All** also includes **Preview only**, **Not in game** and **Unconfirmed** entries. Open **Sources and details** to check evidence. For starter commands and reservations, use **More filters** and expand **Contribute** in an entry.

The worker derives the label from presence, fidelity and the optional `customModel` flag for individually designed geometry drawn with shared tools. Confirming one measurement never promotes the whole object. The `render` filter works alongside existing shared links and registry filters.

[Desktop results](compendium-desktop.png) · [Mobile results](compendium-mobile.png)

## Banks and ATMs

Select **Banks and ATMs** under Business type in [Storefronts](https://montreal-drift.pages.dev/compendium?category=Storefronts&business=Banks+and+ATMs). Try `banque`, `credit union`, `guichet TD` or a real institution name. Choose **Modelled** to find the individually designed bank signs. The [Boulevard Monk entry](https://montreal-drift.pages.dev/compendium?id=store%3Aosm%3Anode%3A3013603653) is searchable as both Banque Nationale and Banque Matinale.

The [bank inventory](../banks.md) supplies stable IDs and source links. When a second source matches a store record, its original ID opens the same entry. These matches and sign placements are estimates. Standalone ATMs retain their own records even when a branch shares the address. Current services and opening status are unverified.

## Vehicles

Search **Vehicles** by English or French name, role or exact ID. The 17 traffic types and player use `vehicle:<kind>` from [vehicleStats](../../src/city/vehicle-stats.js). The sedan uses `vehicle:car`. These records describe types, so they have no address, area or map position.

The preview loads on selection. [Handling estimates](../handling.md#vehicle-handling-in-the-city) use default tuning. Launch and braking are in m/s², top speed in km/h and mass in tonnes. The sedan is the reference for traffic grip and sturdiness. Player comparisons use the player defaults.

See the [fire engine on desktop](vehicle-desktop.png) and the [player car on mobile](vehicle-mobile.png).

## Read an object

`loadRegistry()` in `src/city/contribution-data.js` returns `{ rows, notes }`. Keep the original ID even if a display name changes. Use a row ID plus a component ID to refer to one detail. Do not merge by address, coordinates, brand name or station number. The eight existing signs keep their `store:<key>` IDs and wall locations. The real business name is in `tenant`. The original `name` preserves the game sign. Other store IDs use `store:osm:<type>:<id>`. BIXI uses `bixi:<station_id>`.

| Field | Meaning |
| --- | --- |
| `status`, `owner` | Original registry workflow. An owner may be reserving work. Use the contributors array for attribution. |
| `presence` | In game, Preview only, Absent or Unknown. A playable plain block can be Ready for replacement. An unmatched heritage lead has unknown presence. Absent describes the game representation, without asserting that a business closed. |
| `fidelity` | Procedural for generated geometry, Hand-modelled for individually drawn work, Verified for a checked representation, Unknown when unassessed. A verified measurement never promotes an entire building. |
| `sources` | Source text, URLs, dataset keys and repository paths. Source IDs survive links from the [lead inventories](README.md). Supplements can also carry structured `provenance` such as a snapshot date and external IDs. |
| `contributors` | Array of `{name, role}`. Empty means attribution is unavailable. The live model reads its author from model metadata. Use only existing public contributor handles and documented roles. Keep data providers in sources. |
| `components` | Each detail has a stable local ID, name, fidelity, confidence, evidence strings and its own contributors. Unknown means unassessed. Estimated covers inference and artistic choices. Confirmed applies only to the stated detail. |

A commissioned or hand-drawn model can have estimated proportions. Procedural façades use the [wall rules](../facades.md). Transit entrances use the [station catalogue](../../src/city/transit/README.md). The generic footprint records share their default arrays for memory efficiency. Treat every returned row and nested array as read-only.

## Document a small contribution

1. Find the object ID. Check the underlying model or map data and compare the specific detail with a dated observation or published source. Use a source you can share and note licensing where relevant.
2. In [components.json](components.json), add one record for this ID or edit the existing record. Keep the same component ID across revisions. Preserve earlier roles and sources. A component can describe one measured dimension, a doorway, a ramp or a hand-drawn feature. Record separate components for facts with different certainty.
3. Include only the fields being contributed at object level. Supported keys are `id`, `sources`, `contributors` and `components`. Each component entry is a complete assessment. Supply evidence for Estimated and Confirmed. Verified requires Confirmed. Use an empty contributor list when there is no author metadata. Never convert a claim into a credit.
4. Keep the live model, store or station data authoritative for presence. If a plain footprint is replaced, move the relevant assessment to its new model ID and check that the facts still apply. Retire stale claims. For generated components with the same ID the assessment replaces the defaults and retains earlier author roles.
5. Run `node --test test/compendium.test.js test/contribution-data.test.js`, then `npm test` and `npm run build`. In the browser, inspect the object and the component, including the other side of any shared address. Reviewers should check the actual evidence and attribution. Tests validate structure and identity, not the truth of a claim.

The cathedral example records a 38 m spire verified against [EVOQ Architecture](https://evoqarchitecture.com/en/projects/christ-church-cathedral) and the model's 30–68 m span. The tower below it is estimated. The author's role comes from [building.json](../../buildings/cathedrale-christ-church/building.json).

## Refresh and fallback

The [footprint workflow](registry.md#check-and-refresh) is unchanged. Supplement modules are lazy imports in the worker. `loadStores()` and `loadBixi()` each supply an array of registry rows using packaged data. When one fails to load, the core catalogue, including the eight original storefronts, remains available and a note identifies the missing supplement. The other inventory still loads. Keep generated data in its owning module and run the checks above after refreshing it. The driving game does not import Compendium edits.

The worker reads `PROCEDURAL_STOREFRONT_IDS` from `src/city/procedural-storefronts.js` when available. To override it, pass a set or array of exact rendered store IDs as `loadRegistry({ frontageIds })` for procedural frontages. Only matched inventory rows change presence. Their contribution status stays available for future hand modelling. The eight custom shops take precedence. Never infer a frontage from name, distance or a shared address.

For opt-in BIXI availability, call `loadRegistry({ liveBixi: true })` or use `loadBixiRows({ live: true })` to obtain only the station array. Match on `id` and refresh availability fields only, keeping claims and component edits from the full registry. Missing live data falls back to the local snapshot. Check the provider's observation time before describing a count as current.

## Cycling segments

Choose **Cycling segments** and search a street, borough, facility type or ID. Try `Rue Saint-Denis REV`, `bande cyclable`, `winter`, `Route verte` or `cycle:37961`. Search accepts French accents or plain letters. The details show the municipal classification, the four-season designation and the estimated length inside the playable area. Four-season service does not establish current snow clearance.

Count each municipal feature once. Several features may share a street or form one route. REV and Route verte are attributes and can overlap. The [source snapshot](../cycle-network.md) has 9,248 line parts representing 9,247 features, including 434 REV segments. The Compendium groups both pieces of Chemin Sainte-Marie under `cycle:37961`. It sums their lengths without adding a connector. Coordinates identify the approximate halfway point along the mapped pieces. A road centreline can be several metres from the cycling facility. Do not use the midpoint as a spawn point or the Géobase separation as a curb offset.

- Montréal uses `cycle:<ID_CYCL>`. Official boroughs and facility names come from the municipal data. The street name comes from Géobase when matched.
- Longueuil lacks permanent IDs. The loader supplies a geometry key beginning with `cycle:lg-`. Recheck these IDs after source edits. Directional paths classified as protected are estimates. Winter service is unknown.
- **In game** means the renderer produced at least one strip for the feature. The marking can have gaps and can be hidden by snow. **Absent** requires a negative coverage result for every mapped part. **Unknown** includes unmeasured areas and missing coverage data. A source line alone never establishes rendering. Width and exact placement are estimated independently of the facility type.
- For a proposal, use the Compendium ID and specify the part and street limits. Keep changes to the same feature together. Recheck crossings, parking, winter visibility, BIXI and terrain in the game. Record evidence under `classification` or `placement` using the component workflow above.

After a network refresh, run `node --test test/cycle-compendium.test.js test/contribution-data.test.js test/registry-ui.test.js`. Check the source and part totals, then verify representative present and unmeasured segments with the renderer's coverage data. The worker reads packaged files and needs no municipal API key.
