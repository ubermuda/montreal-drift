# Contributor registry

See the [Compendium guide](compendium.md) to document a component, cite evidence and record contributor roles.

Choose **More filters → Ready to model** and open **Contribute** in the entry for a building starter. The underlying registry keeps the following workflow labels. **Research** means someone still needs to verify the site, even when a geometry query is available. **Site** marks outdoor or infrastructure work that may require game code. **Claimed** shows who is working on it. **In game** includes playable models and implemented storefronts. **Preview only** means a model is isolated from the driving map.

## Pick a footprint

Copy its query and try a dry run first. For example, from the repository root after `npm ci`:

```sh
npm run new -- "fp:0_0:1z0fouy" --dry
npm run new -- "fp:0_0:1z0fouy" --name "Your building" --author your-github-name
```

The exact starter checks that tile against current replacements. It stops if the outline disappeared or is covered. It can include adjoining parts that share the same plain block. The index works in a fresh clone. Starting an outer building requires network access for one missing tile, read into memory. Check the front, address, terrain and neighbouring parts before drawing. Record the verified address and sources in building.json and keep the generated footprint ID. Follow the [building guide](../../CONTRIBUTING.md) for verification and previews.

## Reserve work

For an existing [building](buildings.tsv) or [outdoor lead](outdoors.tsv), set Status to Claimed and Owner to your GitHub username in that list. For generated sites, append the exact registry ID and your username separated by a tab to [claims.tsv](claims.tsv). Use only one method per site. Share the change in a PR. Check neighbouring parts and existing claims for the same property.

On release, remove the generated claim or restore the lead's prior status and clear Owner. When finishing, remove a generated claim in the model PR. In that same PR, update linked leads and clear Owner following the [inventory instructions](README.md). The offline tests reject stale, duplicate and already assigned claims.

IDs stay stable across sorting. A footprint ID combines its tile with a base-36 hash of sorted, undirected edges at map precision. The generator checks collisions per tile. Changed geometry or tiling may require a new claim ID. Models use slugs, stores use permanent brand keys, leads use their first source ID, streets use exact names and crossing groups use the lowest way ID. The custom Jacques-Cartier span has its own key.

## What the counts mean

Use each category separately. The total counts records across different kinds of work. It cannot measure the percentage of Montréal completed.

- The initial scan of 8,565 map tiles found 327,108 rings. Sequential exclusions removed 343 courtyards, 56 rings without plain triangles, 8 built-in matches and 3 duplicate exteriors. Of 326,698 remaining outlines, replacement models touched 150, including 5 partial overlaps. This left **326,548 candidate footprints**. A building can occupy several outlines. Ready indicates a geometry starter, without guaranteeing a separate property or accurate street number.
- The live gallery originally supplied 259 entries including 12 isolated previews. Its 193 transit entries represent individual entrances or sites at 91 stations. A shared façade can also have a building task. The eight storefronts use eleven walls. Potential retail frontage is unknown.
- Source lists supply 3,675 leads. Explicit model links, GPS points inside outlines and unique normalized address hints combine some records. A shared location can retain multiple names. Historical leads and tenants can still overlap. Independent artworks at one point stay separate. Sample addresses and nearest map labels are approximate.
- The map has 6,278 distinct GPS street names. The custom Jacques-Cartier crossing takes the place of its street row. The other 504 connected bridge groups include ramps and drivable decks that may need visual work. Outdoor leads, streets and crossings have no exhaustive real-world denominator.

## Check and refresh

```sh
node --test test/contribution-data.test.js
node tools/landmarks.mjs --check
npm test
```

The first check works offline with the committed index. It validates the map and GPS digest, record shape, claims, IDs, gallery coverage and starter. The second checks the separate TSV inventory. The registry reads current models, storefronts, crossings, claims and lists at load time. New replacement models suppress exact IDs and use rounded outline centres as a fallback until the next full scan. Verify multipart or changed outlines with a full scan for exact triangle coverage.

To refresh, point the generator at a complete read-only copy of the same city data. It compares map.json byte for byte and uses this checkout's GPS. Individual outer tiles have no manifest checksums. It never downloads tiles or rebuilds the map.

```sh
node tools/build-contribution-index.mjs /path/to/full/public/city --check
# If an intentional source change made the index stale
node tools/build-contribution-index.mjs /path/to/full/public/city
node tools/build-contribution-index.mjs /path/to/full/public/city --check
```

Only `src/city/footprints.bin` is generated. It holds gzip-compressed newline-delimited JSON with a header and one record per occupied tile. The check compares decompressed contents. Review changes to counts, links and claims, then rerun the offline checks. The driving game does not load the index.

Map-derived data follows the [city data credits and licensing](../../public/city/LICENSE.md), including © OpenStreetMap contributors (ODbL), Ville de Montréal (CC BY 4.0) and Natural Resources Canada. See the [inventory](README.md) for additional lead sources.
