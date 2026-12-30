# Business locations in the Compendium

The December 2026 snapshot contains 41,441 location records in playable tiles, including the eight [modelled stores](stores.md). 37,217 have at least a street. These are leads for modelling. A named warehouse can identify a site without identifying its tenants. Office towers, industrial parks, upper floors, shared units and businesses outside Montréal’s municipal survey are particularly incomplete. No source verifies every current occupant.

## Sources and reuse

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. [Overpass query](../tools/businesses.ql), base timestamp 2026-12-30T03:11:03Z. Named shops, services, hospitality, offices, crafts, works and commercial or industrial sites. The query also returns entrance nodes.
- Ville de Montréal, [Locaux commerciaux](https://donnees.montreal.ca/dataset/locaux-commerciaux), commercial premises survey, resource 01ded48e-f982-4703-975e-4be0769ef3ee modified 2025-12-15. This survey covers commercial spaces, with limited coverage of offices and industry.
- Ville de Montréal, [Établissements alimentaires](https://donnees.montreal.ca/dataset/etablissements-alimentaires), resource 28a4957d-732e-48f9-8adb-0624867d9bb0 modified 2026-12-28. Only open records in selected fixed commercial categories.

Both municipal extracts are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We filtered, projected, classified and joined the records. The combined database is distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Preserve both attributions. Municipal link fragments identify the source ID in the dataset, even when the portal has no per-record page.

## Reading the data

Use `await loadStores()` from **src/city/store-inventory.js** in the Compendium. Its gzipped JSON asset is local and needs no live API. Keep it out of driving imports. The eight original IDs retain their fictional names and wall coordinates. Real business labels belong in `tenant`. Other rows use the source label as their name. The registry category stays Storefronts for compatibility. Use `businessType` for broad groups and `storeType` for source detail. Absent means no individual model supplied here. The registry can separately match procedural signs.

IDs use `store:osm:<type>:<id>`, `store:mtl:<premise ID>` or `store:food:<business_id>`. They survive spelling and coordinate edits while the source identity persists. A premises ID can outlive a tenant. Replacement source IDs and changes to the preferred match need review on refresh. Positions use map metres, approximate area labels and mapped or municipal points. Way and relation centres can lie outside the premises.

OSM takes priority over premises, then food records. Matching folds accents and case, removes some corporate suffixes, and compares distances. Between sources we accept up to 15 m or 50 m with equal civic numbers, rejecting conflicting numbers and units. Selected extra prefixes such as Boulangerie require the same street and number. Within a source we also consider levels, references and streets. Alternate keys and address origins stay in provenance. Nearby branches may still merge and aliases can remain separate. Conflicting labels are leads. Vacancies, inactive tags, private access, likely practitioner names, contact strings and domestic or mobile food categories are screened. Matching closed food records suppress older survey leads unless an open record exists. Operator changes alone do not establish closure. Source labels may contain eponymous trade names. Never add owner or contact data.

## Refresh

Run from the repository root with curl, Python and uv. Keep raw downloads outside Git. Live refreshes will differ. Archive the scratch inputs privately to reproduce a particular run.

```sh
scratch=$(mktemp -d)
python3 tools/fetch_businesses.py "$scratch"
uv run --python 3.13 --with shapely==2.2.0 --with pyproj==3.8.0 tools/store_inventory.py "$scratch" src/city/store-inventory.bin
uv run --python 3.13 --with shapely==2.2.0 --with pyproj==3.8.0 tools/test_store_inventory.py
npm test
npm run build
```

Check changes to coverage, privacy, source terms and dates, duplicates and all eight model joins before committing. Never rebuild the city for this.

## Entrance evidence

**src/city/store-frontages.json** holds 58 reviewed candidates keyed by inventory ID. A named entrance node or a single main or shop door on a named business building lies within 25 cm of one wall. Each record contains source links, snapshot, distance in metres and a face with x, z, turn in radians, estimated width and wall top. Neither the door nor its estimated width proves current signage, tenancy or visual fidelity. Use original fictional signs only.

To propose additions, point BLOCKS at an existing uncompressed CTY1 block cache matching the map. The inventory itself needs no cache.

```sh
uv run --python 3.13 --with shapely==2.2.0 --with pyproj==3.8.0 --with numpy tools/store_frontages.py "$scratch/businesses.raw.json" "$BLOCKS" "$scratch/candidates.json"
```

Compare candidates by ID and name to the checked-in selection. Review each new door, exclude ambiguous occupants and civic or personal listings, and verify placement at street level. Never copy the full candidate file into the game.
