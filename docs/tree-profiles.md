# Saint-Denis public trees

![Rue Drolet in winter](trees/drolet-winter.jpg)

[Same view before](trees/drolet-before.jpg) · [Autumn foliage test](trees/drolet-autumn.jpg) · [Saint-Denis from above](trees/saint-denis-above.jpg)

## What the inventory tells us

The [Ville de Montréal public tree inventory](https://donnees.montreal.ca/dataset/arbres) (CC BY 4.0, file dated 2026-12-29) supplies the Latin name and DHP, the trunk diameter at breast height in centimetres. All 1,284 trees placed by the [street furniture pilot](pilot-furniture.md) have readings from 4 to 140 cm. Each Compendium record keeps its survey date where available. Old observations can predate pruning, removal or replanting. The 1,040 excluded trees remain searchable with their exclusion reasons.

The importer joins ARROND, INV_TYPE and EMP_NO and verifies the projected location and survey date. Run the furniture build as documented in the pilot. To restore just these fields from the same downloaded snapshot, run the following from the repository root with the original scratch directory and matching local map files.

```sh
uv run --python 3.13 --with shapely==2.2.0 --with pyproj==3.8.0 tools/pilot-furniture/species.py "$scratch" "$PILOT_TILES"
PILOT_TILES="$PILOT_TILES" node --test test/pilot-furniture.test.js test/tree-profiles.test.js
```

## What the game estimates

[Profile selection](../src/city/tree-profile.js) uses genus, with overrides for silver maples and selected upright cultivars. Several smaller flowering trees share the closest available model. 67 trees use the generic profile. Missing species metadata preserves the old tile model. The [18 silhouettes](tree-silhouettes.md) each have two variants, assigned and rotated by position.

DHP drives a saturating size estimate. Small flowering trees approach their height limits faster. Estimated heights range from about 3 to 18.3 m. Crown width and trunk thickness scale together. For 118 trees we narrow the model to keep its upright crown at least 25 cm from the nearest mapped building footprint. This check cannot account for balconies, moving branches or neighbouring crowns. The collision radius follows the rendered trunk base. The Compendium identifies shape and height as estimates.

The renderer shares profile and variant batches across visible tiles, culls trees against the camera and retains each trunk pose independently for impacts. Damaged models are created on demand. The original tile props remain available without the supplement.

## Local measurements

Chrome at 1120 × 680 with the previous overlay and then with species enabled. Each row uses 60 animation frames after loading, followed by a 25 m drive with profiles enabled. Traffic and hardware affect these numbers.

| Start (x, z, heading) | Draw calls | Triangles | Median frame interval (ms) |
| --- | --- | --- | --- |
| Saint-Denis (-438, -2218.6, 0.995) | 168 → 191 | 439,606 → 453,718 | 16.7 → 16.6 |
| Drolet (-2540, -3460.8, 0.99) | 176 → 204 | 532,017 → 539,993 | 16.7 → 16.7 |
| Saint-Denis (-640, -2349, -2.15) | 173 → 199 | 452,472 → 465,714 | 16.7 → 16.7 |

Across all 43 tiles before camera culling, the updated measurement script counts 3,928 tree and hydrant instances in 193 batches with 830,792 triangles. Applying the patches took a median 3.76 ms across 101 local Node runs. This measures tile preparation separately from drawing.
