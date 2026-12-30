# BIXI stations

The winter game uses a packaged observation from **2026-12-30 03:06:13 UTC** (December 29 in Montréal). The [operator announced 267 stations for November 16, 2026 through April 14, 2027](https://cdn.bixi.com/wp-content/uploads/2026/11/Communique_BIXI-a-l-annee_FR.pdf). The [BIXI Montréal open data feed](https://bixi.com/en/open-data/) reported **262** installed stations accepting rentals and returns. The game uses those IDs. It does not guess which five stations explain the difference.

The compendium adds a second observation from October 15, 2026. The [CityBikes archive](https://data.citybik.es/dumps/by-network/2026/202610-bixi-montreal-stats.parquet) recorded 1,079 distinct operator IDs that day. Of these, 881 fall within playable tiles, including all 262 winter IDs. The additional 619 records describe historical service. A missing winter observation cannot establish permanent closure. The archive retains the last recorded timestamp and counts per station that day. A public station number, when available, is separate from the stable key `bixi:<station_id>`.

## Placement and limits

Coordinates in the inventory are the observations, projected to EPSG:2950 with the game's rounded origin. Area names are the nearest map labels. The importer estimates a rack centre up to 12 m away. It tests a complete platform with a 1.5 m withdrawal aisle touching mapped sidewalk, plaza or park. A platform can sit on adjoining level snow. The search excludes roads, kerbs, ice, widened snowbanks, buildings, stairs, props, bus stop and junction clearances and transit entrances. It rejects steep grades and tile-edge crossings. These are gameplay estimates. Doorways and local accessibility conditions are not surveyed.

242 winter stations have eligible positions. The other 20 have inventory entries only. 749 October sites have candidate placements for matching live IDs. A station absent from the active feed, moved more than 1 m from a checked position, or lacking a fit cannot create a new rack. Active sites without a model still provide counts. Newly inserted walls near the player wait for a later refresh. Collision covers the platform, including empty bays, and unloads with its tile. Tractor routes conflicting with the platform are withheld.

At close range each rack uses one shared mesh plus at most one instanced bicycle draw. Three, five or eight bays represent a longer row. The number of models approximates occupancy and drops to zero for an empty rack. Beyond 110 map metres the bikes disappear and the rack simplifies. Beyond 330 m the rack is culled.

![Station 26 from the street](bixi-street.png)
![Station 26 and clear approach from above](bixi-overhead.png)

Check both directions along de Maisonneuve near Mansfield at x −167, z −91. Use `node --test test/bixi.test.js` for grade, both sides of contact, unload, seasonal changes and offline behavior.

## Optional live service

`createLiveBixi` in `src/city/live-bixi.js` exposes the shared switch and reports the nearest station within 45 map metres, including exact reported bikes and free docks. `loadBixi({live:true})` exposes the same data for the compendium. The browser requests [information](https://gbfs.velobixi.com/gbfs/2-2/fr/station_information.json) and [status](https://gbfs.velobixi.com/gbfs/2-2/fr/station_status.json) without credentials. No player coordinates are sent. The game checks at most once per minute. Reports include the feed timestamp in milliseconds. Each station also has a separate last-report time that can be older than the feed.

A valid pair is reused for one minute, then retained for up to six hours on failure. Browser storage is optional. Workers use memory. Failed requests, malformed feeds, rate limits or expired caches revert to the labelled winter snapshot. Disabling live mode cancels the pending request. The offline game needs no operator service. The regular-season archive loads separately when opening the compendium or enabling live service.

## Refresh without changing the map

Use Node 22.12+ and Python with numpy, pyproj, shapely 2 and duckdb. Run from the repository root after `npm ci`. Download the GBFS pair within ten minutes of each other during the documented winter period. Review dates in the importer when moving to a new season.

```sh
cache=$(mktemp -d)
mkdir -p "$cache/outer"
for part in station_information station_status; do
  curl -fsSL "https://gbfs.velobixi.com/gbfs/2-2/fr/$part.json" -o "$cache/$part.json"
done
curl -fsSL https://data.citybik.es/dumps/by-network/2026/202610-bixi-montreal-stats.parquet -o "$cache/oct-full.parquet"
for season in winter regular; do
  flag=""
  if [ "$season" = regular ]; then flag=--regular; fi
  python3 tools/bixi.py "$cache" $flag --tiles | grep '^https://' | while read -r url; do
    curl -fsSL "$url" -o "$cache/outer/${url##*/}"
  done
  python3 tools/bixi.py "$cache" $flag
done
```

Only the two BIXI JSON snapshots are written in the repository. Check the counts, update this document and inspect changed sites before committing. The live projection uses a cubic approximation fitted to a 41 × 41 pyproj grid around the map centre. Tests compare it with saved station coordinates.

## Sources and reuse

- Station locations, identifiers and counts © BIXI Montréal, [station status catalogue](https://donnees.montreal.ca/api/3/action/package_show?id=bixi-etat-des-stations), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The snapshots join station records, project locations, retain selected fields and add estimated placements.
- Bike-share data by CityBikes contributors and available from https://data.citybik.es. The regular-season extract uses the operator UID, checked against the archive's nuid. The [archive](https://data.citybik.es/) and derived databases are shared under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- Placement estimates use [game map sources](../public/city/LICENSE.md), © OpenStreetMap contributors (ODbL), [STM bus stop clearances](parking.md) (CC BY 4.0), and terrain from Mapzen and Natural Resources Canada (Open Government Licence – Canada).
