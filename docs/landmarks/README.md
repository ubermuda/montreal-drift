# Choose a Montréal landmark

For ordinary footprints, exact starter IDs, generated claims and coverage counts, see the [contributor registry guide](registry.md).

Open the [building list](buildings.tsv) and start with **Ready**. Those rows have a starter query that found a replaceable footprint. Search by borough, street or name. On GitHub each TSV opens as a filterable table. A spreadsheet works too.

| List | What to look for |
| --- | --- |
| [Buildings](buildings.tsv) | Ready projects first, then heritage buildings, venues, towers, churches and other leads |
| [Outdoor sites](outdoors.tsv) | Parks, public art, squares and infrastructure that may need scenery or game code |
| [Existing models](models.tsv) | Every entry in the gallery, including built-in landmarks, stations and preview-only models |

## Start here

Try one of these from the repository root after `npm install`. Heights come from the game map. They can miss a tower or spire.

| Starter query | Corners | Height | What to study |
| --- | ---: | ---: | --- |
| Bain Schubert | 5 | 9 m | Entrance and masonry |
| Théâtre de Verdure | 4 | 9.5 m | Stage canopy and open sides |
| Tour de ventilation nord du tunnel Wellington | 12 | 11.3 m | Vent screens and roofline |
| Centre des sciences de Montréal | 12 | 11.3 m | Long waterfront elevation |
| Musée McCord Stewart | 10 | 26 m | Contrast between the wings |
| Église Saint-Pierre-Apôtre | 14 | 23 m | Lancet windows and spire |
| Église Saint-Jean-Baptiste | 41 | 26.4 m | Portico, towers and transept |

```sh
npm run new -- "Bain Schubert" --dry
```

1. Check [existing models](models.tsv) and search the building list for alternate names and addresses. One site can have multiple historical names, tenants or parts. Check open contributions for the same footprint.
2. Use the **Starter query** or address with `--dry`. Confirm the street and size before drawing. **Research** means the site needs verification. It may have changed, disappeared, or share a building. **Site** needs a separate scope check. Avoid replacing a neighbouring building to add a park or sculpture.
3. To claim a row, change its status to **Claimed** and put your GitHub username in **Owner**. Share that change so others can see it. Return abandoned claims to Ready or Research and clear Owner.
4. Follow the [building guide](../../CONTRIBUTING.md). Keep each model in its own pull request. Handle tracker updates separately.
5. After a model lands, set the matching rows to **In game**, enter its folder name in **Preview slug**, then run `node tools/landmarks.mjs`. Commit the refreshed tables. Use `node tools/landmarks.mjs --check` to check slugs, statuses, owners and gallery coverage without writing.

With `npm run dev` running, open `/gallery.html` or use `/preview.html?building=biodome-de-montreal` with any preview slug. **Preview only** means the gallery has a model outside the playable area. The models table counts entrances separately. A site row and a gallery row can describe the same landmark.

## Coverage and credits

This is a working inventory. It includes all gallery entries and a broad selection of research leads. Historical records can include demolished structures, former names and obsolete addresses. The source IDs preserve links between combined records. New leads can use a unique ID such as `local-001` and a reference below.

- **H** refers to the row number (`_id`) in the Ville de Montréal [heritage archive](https://donnees.montreal.ca/dataset/les-edifices-patrimoniaux-de-montreal). All 1,336 source records were considered. Check the [current heritage directory](https://montreal.ca/repertoire-patrimoine-bati) for updates.
- **L** refers to the `ID` in the city's [Lieux d’intérêt](https://donnees.montreal.ca/dataset/lieux-d-interet) walking guide. Selected cultural, civic, recreational and architectural sites were retained. Repeated IDs have a suffix.
- Both city datasets are © Ville de Montréal, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Names and addresses were normalized, related entries combined and locations approximated where needed.
- **G** gives the game's GPS coordinates (x,z) for selected named buildings and venues. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The combined site database is shared under ODbL. See the [map credits](../../public/city/LICENSE.md). Areas marked “near” are nearby map labels.
- **T1–T3** come from [Tourisme Montréal’s architectural icons](https://www.mtl.org/en/experience/montreal-most-famous-icons). **T4** is [La Grande Roue](https://www.lagranderouedemontreal.com/).

Real names here identify locations. Use invented names and original lettering on model signs, as described in the [drawing rules](../../AGENTS.md).
