# Island façades

The fifth look from the Montréal wall prototype is the default throughout the game. Masonry shows joints and courses on stone. Cartoon gives brick houses and condos little groups of bricks, heavier frames and slightly crooked windows. Paper keeps concrete and glass towers clean. The colours and window lights tie the three treatments together.

![Old Montréal, Mile End, downtown, Maisonneuve, Pierrefonds and Anjou](facades.jpg)

These generic façades remain unverified. For a specific building or street, [review each real frontage](../CONTRIBUTING.md#review-every-requested-frontage) before modelling it.

## What comes from the map

The [wall shader](../src/city/facade.js) shares the existing ground and building draw call. It measures each wall in local metres before terrain displacement, so the windows stay aligned on hills. Both triangles of a wall end on its lower starting corner. That vertex supplies the finish, width and top height. There is no new collision or parking geometry.

The building dimensions and streets come from the game's map. The [Ville de Montréal property roll](https://donnees.montreal.ca/dataset/unites-evaluation-fonciere) provides construction dates and uses under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We match lot points to ground footprints and estimate missing years from neighbours of similar height. Materials are **estimates** from age, use, size and a stable seed. A 30 m sight line distinguishes street fronts from side and rear walls. Street-facing retail bays can come from a mapped shop or the property's use. Shop windows, balconies and colours are invented.

Existing [storefronts](stores.md) have their own opaque wall panels in front of the shader. The street review covers eight stores and their three side walls.

![All eleven shop faces with the mixed façades behind them](facades-stores.jpg)

## Refresh the material file

The game ships with `src/city/facades.bin`. Only refresh it when the source geometry or material rules change. Use an existing map cache containing the individual `data/blocks/*.city.json` files and their corresponding tile folders. The generator reads that cache without writing any tiles. The combined `all.city.json` is excluded.

```sh
# Skip this download if the matching roll is already cached.
python3 tools/map/import_roll.py data/roll.json
uv run --no-project --python 3.13 --with shapely==2.2.0 --with numpy --with mapbox-earcut --with pyproj==3.8.0 python -B tools/map/facades.py data/blocks data/roll.json src/city/facades.bin
node --test test/facade.test.js
```

The little-endian file begins with a 32-bit tile count. Each 16-byte directory record holds the tile centre (two signed 16-bit metres), wall checksum, byte offset from the end of the directory and byte length (three unsigned 32-bit values). Each data byte covers one to eight walls. The high three bits hold run length minus one. The low five bits hold material 0–8 plus 9 for a shop. No lot records ship to the browser.

The loader uses the original triangle order even for hidden buildings. A missing entry or mismatched wall checksum falls back to the tile's original building tags. The island-wide test checks coverage. The downtown test checks the individual wall assignments against tracked geometry.
