# Churches in the Montréal Compendium and GPS

Try `églises`, `churches`, `converted churches`, `anciennes églises`, `Saint Joseph's Oratory` or `Salle Bourgie`. Search also understands the supplied French, English, alternate and historical names where available. The interface keeps local names. Translations are incomplete.

![Four documented conversions in the Compendium](mtl77-compendium.jpg)
![Finding the Oratory from the car](mtl77-gps.jpg)

## Scope and evidence

The offline [index](../src/city/church-index.json) is derived from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/) of 26 December 2026 and distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Each ID resolves at https://www.openstreetmap.org/ followed by its type and number. The Compendium exposes these sources and keeps the original model, lead or footprint ID as well as aliases such as `church:way:4320792`.

The 397 records count named church sites and congregations on Montréal island and Île des Sœurs, including chapels, cathedrals, basilicas and some worship spaces in shared buildings. This is neither a census of operating churches nor a count of distinct historic structures. Positions are estimated from mapped points or projected centroids. GPS may use an existing nearby pin. No entrance or wheelchair access is verified here.

| Label | Records | Evidence |
| --- | ---: | --- |
| Active | 4 | Published worship information from [Notre-Dame](https://www.basiliquenotredame.ca/en/hours-and-rates), [Christ Church](https://www.montrealcathedral.ca/), [Saint Patrick](https://stpatricksmtl.ca/) and [Saint Joseph's Oratory](https://saint-joseph.org/fr/messes/). |
| Mapped worship | 369 | OSM place of worship tag. Current services unverified. |
| Converted | 4 | [Bourgie museum and concert hall](https://www.mbam.qc.ca/fr/le-musee/pavillon-claire-et-marc-bourgie/), [Théâtre Paradoxe](https://www.theatreparadoxe.com/fr/a-propos-du-theatre-paradoxe) ([former church](https://www.lieuxdeculte.qc.ca/fiche.php?LIEU_CULTE_ID=109583)), [Maison St-Raphaël hospice](https://maisonstraphael.org/wp-content/uploads/2019/11/maison-sr_rapport-annuel-en-final.pdf#page=5) and [Place Delacroix housing](https://cdn-contenu.quebec.ca/cdn-contenu/adm/min/culture-communications/publications-adm/rapport/Patrimoine_religieux/rapport-barcelo.pdf#page=61). |
| Former | 1 | [Sainte-Brigide](https://www.lecarrousel.net/fin-du-projet-dimmobilisation-le-cube-dans-lancienne-eglise-sainte-brigide-de-kildare-a-montreal/). The proposed theatre project was cancelled. Current use unknown. |
| Unverified | 19 | Named church structures without enough evidence to classify present use. |

The [review table](../src/city/churches.js) records the links checked on 30 December 2026. Contribution status, model fidelity and current use are separate. No geometry changes.

## Reproducing the snapshot

Use the dated PBF at `data/Montreal.osm.pbf` and an existing complete copy of the game's tile directory. BBBike rotates its files. Review the date guard, IDs, exclusion list, links, counts and documentation before using a later snapshot.

```sh
python3 -m venv data/venv
data/venv/bin/pip install osmium shapely pyproj
data/venv/bin/python tools/churches.py data/Montreal.osm.pbf
node tools/church-index.mjs /path/to/complete/public/city
node --test test/churches.test.js test/contribution-data.test.js
```

1. Select nodes and areas tagged as church, chapel, cathedral or basilica buildings (including disused buildings), or Christian places of worship, within the two land polygons in the game configuration. Project to the game grid. Untagged, unnamed, unmapped and differently classified sites can be missed.
2. From 499 candidates remove 63 unnamed, 16 reviewed institutions or ambiguous sites and 17 meeting or assembly hall records identified by name or denomination. Consolidate six reviewed duplicate pairs, keeping secondary IDs. Proximity alone never merges congregations.
3. Match GPS labels by normalized name within 90 metres. Accept a footprint candidate only for a single containing exterior in the frozen index. Prefer explicit model and lead links or existing GPS associations over centroid containment. First Baptist Church and Église Adventiste Mouvement de Réforme share a footprint candidate and retain separate identities.
4. Against the initial registry, 380 records reuse footprints, eight reuse leads and four reuse existing models. Five are additional research records. Older leads with ambiguous addresses can remain outside the category. Verify changes against subsequent registry revisions before publishing a refreshed index.
