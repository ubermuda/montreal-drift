# Montréal hospital sites

Choose **Hospitals** in the Compendium. Search for a facility, a common English name, an access address or a stable ID. Related sites link shared campuses and facilities. In the driving GPS, try **hospital**, **hôpitaux**, **Montreal Children's Hospital**, **CHUM plaza** or **CHUM urgence**. Use Navigate or preview a teleport. These are game destinations. Never rely on them for medical care or real directions.

## What the 44 records mean

The snapshot includes 42 reviewed physical installations among 313 rows in Montréal health region 06, plus two facilities described by the MUHC. It groups them as 38 facility records, four long-term care sites with hospital names, one Glen campus and one Jewish General pavilion. Counts describe directory records. Several share a building, street access or campus. This is a selection of hospitals and specialist sites across the island. It does not claim complete coverage of all health services, emergency departments or doors.

The [MSSS M02 installations file](https://www.donneesquebec.ca/recherche/dataset/fichiers-cartographiques-m02-des-installations-et-etablissements) identifies places separately from their managing organizations. Of 85 Montréal installations carrying CHSGS or CHPSY missions, the selection includes 37. Those flags also occur on clinics, research centres and other services. Conversely, the Royal Victoria and Montréal Children's installations have neither flag. Names, missions and civic addresses were reviewed together. Historical building leads do not establish current medical services.

[MUHC Glen site](https://muhc.ca/glen-site) and [campus access](https://muhc.ca/getting-glen-site) identify the Children's, Royal Victoria, Chest Institute and Cedars Cancer Centre. The latter two use the shared campus point and have independent IDs. [Shriners](https://www.shrinerschildrens.org/en/locations/canada/patients-and-families/getting-here) has its own installation at 1003 Décarie on the same site.

## Locations and visible coverage

The directory contains eight documented access descriptions across six records. See the per-entry references in [the loader](../src/city/hospitals.js). A confirmed address establishes a street or entrance name. Door positions, grades and GPS approaches are estimates. Site coordinates are rounded local map metres. GPS projects onto a named street, preferring the published approach or civic street within 500 m and otherwise using a nearby named road. It excludes motorway, trunk and raceway edges. The regular landing preview, collision checks and confirmation remain in force.

CHUM keeps its existing model ID and the alias `hospital:51236297`. [The plaza and Sanguinet main doors](https://www.chumontreal.qc.ca/patients/se-rendre-au-chum) differ from [the emergency entrance](https://www.chumontreal.qc.ca/repertoire/urgence). Visible entrance details are joined by both hospital and entrance ID from the renderer inventory. The other facilities have unknown model presence. A GPS result, procedural footprint or verified address alone cannot establish visual coverage. Existing standalone leads redirect to the hospital, while individual footprints remain separate modelling targets.

## Refresh

1. Download **Installations CSV** from the M02 link above. The pinned edition has DATE_MAJ 2026-12-07. Attribution goes to Installations, Fichier des établissements (M02), Ministère de la Santé et des Services sociaux, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes include selection, shortened labels, aliases, grouping and conversion to game coordinates. Roads derive from © OpenStreetMap contributors (ODbL), addresses from Ville de Montréal (CC BY 4.0). See [map sources](../public/city/LICENSE.md).
2. For a new edition, review changed installation codes, active names, missions and addresses, including sites outside the two hospital mission flags. Check official access guides and campus groupings before updating the hash and selection in [the generator](../tools/hospitals.py). Preserve IDs or record aliases if sites change. Never infer an entrance from a point alone.
3. Run `python3 tools/hospitals.py path/to/installationscsv.csv` from the root with Node installed. Only the packaged hospital JSON is written. No runtime calls to health providers are needed.
4. Run `node --test test/hospitals.test.js`, `npm test` and `npm run build`. Check hospital search, ordinary addresses, shared locations, detail links and the CHUM preview in the browser. Compare entrance IDs against the visible list after renderer changes.
