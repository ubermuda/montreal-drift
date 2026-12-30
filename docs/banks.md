# Montréal banks and cash machines · MTL-85

Call `await loadBanks()` from [bank-index.js](../src/city/bank-index.js) on demand. It returns a local snapshot or an empty array if unavailable. Each row has a stable `id`, public `name`, normalized `brand`, `kind`, `address`, nearest map label `area`, world metres `x` and `z`, and `sources` (URLs, primary first). Use the ID to join the Compendium. A branch and a separately mapped ATM can share an address. Empty fields are unknown. An unnamed ATM displays “Guichet automatique”.

The snapshot covers 350 bank locations, 90 caisses or credit unions and 73 ATM points. Excluding ATMs, there are 88 Desjardins, 71 Banque Nationale, 63 RBC, 59 TD, 59 BMO, 44 Banque Scotia, 31 CIBC and 21 Banque Laurentienne records, plus four other institutions. Some locations may offer advisory services only. These counts describe mapped records. Opening status, services and exact entrances are unverified.

## Evidence and estimates

- [Business inventory](store-inventory.md) supplies branch identities and coordinates. Its December 30, 2026 OSM bank records take priority. The older HSBC label is unresolved and Western Union money transfer is excluded. Two pairs of Desjardins pins 18 and 22 metres apart appear redundant. The better documented pin retains both links in each case ([Queen Mary](https://www.openstreetmap.org/node/9165820500) and [operator-tagged location](https://www.openstreetmap.org/node/12105379721)). These matches are estimates.
- [Ville de Montréal commercial premises](https://donnees.montreal.ca/dataset/locaux-commerciaux), December 15, 2025, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Addressed consumer-service records with explicit institution names supplement coverage. Municipal URL fragments identify source records. Same-brand, same-kind matches within 35 m add evidence. Out to 100 m ambiguous duplicates are suppressed. An ATM within 35 m of an otherwise unmatched same-brand municipal listing precludes assuming a branch. These estimates can omit neighbouring branches or retain outdated tenants.
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), via the [BBBike Montréal extract](https://download.bbbike.org/osm/bbbike/Montreal/), December 26, 2026 UTC. SHA-256 `fa9aa49c40c6206d32dd4b48d1554993b6102920ac55cf2d124e129330b15733`. The derived database is available under ODbL. ATM nodes and ways use the existing business projection, playable tiles and duplicate checks. Explicit municipal ATM listings qualify too. The importer ignores branch-level `atm=yes` and filters named crypto kiosks. Anonymous machines may still be misclassified.

### Excluded address

[Centre Hortense-Duclos](https://www.portailconstructo.com/actualites/inauguration_centre_hortense_duclos) occupies 5599 rue Laurendeau. The former Desjardins branch was vacant by 2019. Exclude the stale municipal tenant and the [indoor ATM pin](https://www.openstreetmap.org/node/12821052855) within five metres. The May 2025 ATM record predates the July announcement and continued access is unconfirmed.

## Refresh

Keep the packaged business inventory and use a local PBF. Review changed identities, duplicate pairs and counts before committing. No map rebuild or live calls are required.

```sh
uv run --with osmium --with pyproj --with shapely python -B tools/bank_index.py /path/to/montreal.pbf
node --test test/bank-index.test.js
```
