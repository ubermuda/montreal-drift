# Fuel stations

![Verdun, facing east](west.png)

## Data contract

For GPS use `await loadFuelSearch()` from `src/city/fuel-search.js`. It returns `{id,name,brand,address,area,x,z,kind:'fuel'}` records from an independent compressed snapshot. It caches the decoded rows and returns an empty list on failure so other GPS results stay available. Regenerate with `node tools/fuel-search.mjs` after changing either inventory.

`src/city/fuel-inventory.js` exports `await loadFuel(stores?)`. Pass the existing store array to avoid a second decode. Without an argument it uses the packaged store inventory. Merge the returned records into the business list by **id**. The source is an existing tenant or its recorded duplicate. No nearest-name joins or new ID namespace are involved.

Each row retains the business ID, real name, brand, address, area, x, z, provenance, contributors, components and sources. Missing addresses stay empty. The additions are `kind: 'fuel'`, `category: 'Fuel stations'` and evidence components. A rendered site has `modeled: true`, `status: 'In game'`, `presence: 'In game'` and `fidelity: 'Procedural'`. Real names belong to search and the Compendium. The in-world labels use fictional names and the project's stroke lettering.

The December 2026 snapshot matches **214** named fuel sources in playable tiles, including eight linked as secondary sources on convenience stores. **112** have usable canopy geometry and clearance. The other 102 remain business records. An address, brand or mapped fuel pin alone cannot establish a safe layout. The snapshot does not establish operating status or fuel availability.

## Evidence and estimates

The [OpenStreetMap](https://www.openstreetmap.org/copyright) extract is © OpenStreetMap contributors, ODbL 1.0, 2026-12-30 04:52 UTC. The derived database in `src/city/fuel.json` is distributed under the same licence. Attribution and source links for the underlying business and address records travel with each row.

- At [rue Galt and boulevard Champlain](https://www.openstreetmap.org/node/798956276) the [canopy](https://www.openstreetmap.org/way/503660124) covers four mapped dispensers at [one](https://www.openstreetmap.org/node/14298130272), [two](https://www.openstreetmap.org/node/14298130273), [three](https://www.openstreetmap.org/node/14298130274) and [four](https://www.openstreetmap.org/node/14298130275). The central aisle follows [this service road](https://www.openstreetmap.org/way/1569572764).
- At [915 rue Ontario Est](https://www.esso.ca/fr-ca/find-station/montreal-qc-esso-200330062), four mapped lanes cross the [roof](https://www.openstreetmap.org/way/345473071). Three estimated islands occupy gaps between those lanes. The [roadside sign](https://www.openstreetmap.org/node/11921094279) uses dashes in place of prices.
- [455 rue Guy](https://www.petro-canada.ca/fr/entreprises/petro-pass-pres-de-chez-moi/455-rue-guy-montral) remains a search result. Its candidate canopy failed the frozen-map obstacle check.

There are 206 islands. Four have individual pump points and the rest are estimated from the roof and, at 85 sites, crossing service roads. Dimensions, pump count outside the four mapped points, colours, lights, orientation, 4.7 m minimum nominal clearance and pavement extent are interpretations. Only five brand-matched roadside sign positions passed clearance checks. No price feed, live inventory or refuelling mechanic is implied.

## Refresh and checks

From the repository root use Python with pyproj and Shapely 2. Save raw data and outer tiles outside the repository. The optional `--fetch` reads missing frozen outer tiles from the development tile mirror. Omit it to repeat with a populated cache. The script reads the existing map and writes only `src/city/fuel.json`.

```sh
curl -fsSL --data-urlencode data@tools/fuel.ql https://overpass-api.de/api/interpreter -o /tmp/fuel-osm.json
python3 tools/fuel.py /tmp/fuel-osm.json /tmp/fuel-tiles --fetch
node tools/fuel-search.mjs
node --test test/fuel.test.js
```

The renderer shares one mesh per occupied tile with the existing prop material. The first island owns the whole site, even across a seam. The apron follows terrain cuts. Island and sign base outlines enter the tile's collision grid. Roof spans leave the aisles open. The simulation uses horizontal footprint collisions, with no separate ceiling contact. The package works without an external fuel service. Outer map areas still need their normal game tiles.

Both example sites were driven through in both directions. The Verdun example uses the outer game tile. The focused test runs offline with the actual central tiles and a standalone copy of the outer fuel geometry.

| Ontario, north approach | Reverse approach |
| --- | --- |
| ![Ontario forecourt](front.png) | ![Reverse approach](reverse.png) |
| ![Overhead view of the corner](top.png) | ![Inside the canopy](pump.png) |
| ![Price display](sign.png) | ![Verdun, facing west](east.png) |
