# Montréal public libraries and museums

[The inventory](../src/city/culture-sites.json) is a curated snapshot shared by the GPS and Compendium search workers. It needs no live service. Search for `Pointe Claire library`, `bibliothèque Valois`, `BAnQ`, `Musée Redpath` or `Redpath Museum`. Accents are optional.

![Pointe-Claire's two public branches in GPS](culture/gps.jpg)
![Redpath Museum in the Compendium](culture/compendium.jpg)

## Coverage

* **61 public library records** from [BAnQ’s Québec directory](https://www.donneesquebec.ca/recherche/dataset/bibliotheques-du-quebec), [2025-2 CSV](https://www.donneesquebec.ca/recherche/dataset/a5a36aa3-1b1a-4dd1-a78b-23008e368ef7/resource/b5119897-c901-4a0d-87c4-4bd1c84dd282/download/bottin_2025-2.csv), administrative region 06. Keep each service point separate, including independent municipalities and the Grande Bibliothèque. Private, school and university libraries are excluded from this category. Other map records retain their own classifications.
* **59 library destinations** in GPS. The Compendium retains [Belleville](https://montreal.ca/lieux/bibliotheque-belleville) as a closed site and the [temporary Île-Bizard service](https://montreal.ca/lieux/bibliotheque-de-lile-bizard) outside playable tiles. Recheck both when updating the directory.
* **49 selected museum destinations**, including historic sites and science centres. Start with 37 Montréal entries from the [Société des musées du Québec guide](https://www.donneesquebec.ca/recherche/dataset/institutions-museales-du-guide-des-musees-du-quebec) of 24 February 2022. Additional records include eight mapped museums, three distinct [PHI addresses](https://phi.ca/en/) and the Museum of Jewish Montréal. Coverage is selective. Individual sources and changes of address are recorded alongside the sites. A destination gives a location only. Check the institution for opening dates and exhibitions.

## Reviewing a point

1. Keep the existing `library:` or `museum:` ID through name and address changes. IDs use municipal identifiers, guide UUIDs, OpenStreetMap references or fixed local slugs. Keep former names as aliases where useful. Check for an existing hand model, city lead and legacy GPS labels before adding a site. The `gps` triples identify individual superseded labels by exact coordinates and name. Sharing an address alone does not identify the same institution.
2. Record projected game metres in `x,z`. The [Ville de Montréal places inventory](https://donnees.montreal.ca/dataset/lieux-d-interet), guide points, address index, mapped sites and model coordinates supply estimates. The library directory, museum guide and city places are adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [city data licences](../public/city/LICENSE.md) for the base map.
3. Only set `entrance` for a reviewed main entrance node on the matching mapped building. Eight points meet this standard in the [Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/) of 26 December 2026, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. For instance, the [museum’s entrance information](https://www.mbam.qc.ca/en/information/addresses/) identifies the pavilion at [node 10114462092](https://www.openstreetmap.org/node/10114462092). Verification applies to mapped location only. Accessibility and current public access have not been field checked. Keep ambiguous doors in shared buildings as site estimates.
4. Run `node --test test/culture.test.js`. Review the coverage counts, bilingual results, model links, playable tiles and endpoint in GPS. Check the Compendium by site ID as well as by name.
