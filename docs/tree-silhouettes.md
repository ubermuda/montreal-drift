# Saint-Denis tree silhouettes · MTL-62

Run `npm run dev` and open [/tools/tree-silhouettes.html](../tools/tree-silhouettes.html) on the dev server to compare both variants, snow, summer, autumn and shaken branches. Run `node --test test/tree-silhouettes.test.js` to check the geometry contract.

![Winter silhouettes at equal height](trees/winter.jpg)
![Summer silhouettes at equal height](trees/summer.jpg)

## Using the models

`treeSilhouette(profile, variant = 0, { snowy = true } = {})` in [tree-silhouettes.js](../src/city/tree-silhouettes.js) returns a fresh non-indexed Three.js BufferGeometry. Reuse one per profile and variant across instanced batches. Each has 184–384 triangles, no material groups and just position, linear color and glow. The supported variants are 0 and 1. Use the exported TREE_PROFILES array for iteration. Unknown keys fall back to generic.

- Model units are estimates. Every intact model is 6 m tall with maximum horizontal radius TREE_RADII[profile]. Apply the inventory scale separately. The ground pivot is at the origin, with a straight trunk tapering from 0.18 m radius to 0.16 m over the first metre. Keep the existing post types and 0.45 m break height.
- Cache an untouched copy of the color array before applying seasonal tints. As in city.js, tint only blue-white vertices with blue ≥ 0.5 and blue ≥ red. Use the evergreen tint for pine and spruce. All other profiles use deciduous tints. No lights are added to inventory trees.
- For damage use `treeSilhouette(profile, variant, { snowy:false })` with the same instance transform. This retains the same wood and removes deciduous pads. Pine and spruce retain the needle skirts and closed pads, with snow colours replaced. Pass the result to the existing break logic. The geometry module has no placement, physics, season state or network side effects.

## Evidence and limits

The [pilot snapshot](pilot-furniture.md) uses [Ville de Montréal public trees](https://donnees.montreal.ca/dataset/arbres) under CC BY 4.0. Its 1,284 placed tree rows include 163 labelled Érable argenté, 71 Érable de Norvège, 70 Févier Skyline, 68 Frêne de Pennsylvanie and 51 Micocoulier occidental before grouping cultivars. Profiles represent characteristic habits. Cultivar, age, pruning, branch topology, snow load and dimensions for an individual tree cannot be recovered from its name. The two deterministic variants are artistic choices. The rendering layer owns the mapping.

Botanical references below are from NC State Extension except the upright aspen from Oregon State University. Only descriptions of form informed the hand-built geometry.

| Profiles | Visual cue and reference |
| --- | --- |
| maple, silverMaple | [Norway maple](https://plants.ces.ncsu.edu/plants/acer-platanoides/) rounded mass and [silver maple](https://plants.ces.ncsu.edu/plants/acer-saccharinum/) broad forks |
| locust, coffeetree | [Honey locust](https://plants.ces.ncsu.edu/plants/gleditsia-triacanthos/) fine, open branches and [coffeetree](https://plants.ces.ncsu.edu/plants/gymnocladus-dioicus/) sparse, heavy twigs |
| ash, hackberry, oak | [Green ash](https://plants.ces.ncsu.edu/plants/fraxinus-pennsylvanica/) opposing limbs, [hackberry](https://plants.ces.ncsu.edu/plants/celtis-occidentalis/) uneven dome and [red oak](https://plants.ces.ncsu.edu/plants/quercus-rubra/) broad lateral spread |
| linden, ginkgo, elm | [Linden](https://plants.ces.ncsu.edu/plants/tilia-cordata/) oval, [ginkgo](https://plants.ces.ncsu.edu/plants/ginkgo-biloba/) taper and [elm](https://plants.ces.ncsu.edu/plants/ulmus-americana/) vase with arching ends |
| columnar, poplar | Narrow horticultural forms and [upright Erecta aspen](https://landscapeplants.oregonstate.edu/plants/populus-tremula-erecta). Broad poplars can differ substantially. |
| crabapple, lilac, birch | [Malus](https://plants.ces.ncsu.edu/plants/malus/) twiggy lower forks, [tree lilac](https://plants.ces.ncsu.edu/plants/syringa-reticulata/) multiple stems and [river birch](https://plants.ces.ncsu.edu/plants/betula-nigra/) upright stems |
| spruce, pine | [Blue spruce](https://plants.ces.ncsu.edu/plants/picea-pungens/) low tapered tiers and [Austrian pine](https://plants.ces.ncsu.edu/plants/pinus-nigra/) stout branches with a higher dome |
| generic | Neutral game fallback for unresolved names |

## Street check

These are development previews of the meshes at seven existing inventory transforms near Mont-Royal. The browser temporarily substituted the models for three Févier Skyline, three Orme and one Chicot du Canada. Other trees kept the base renderer. No tile or placement changes are included here.

![Looking south toward the locusts and elms](trees/south.jpg)
![Looking north toward Mont-Royal](trees/north.jpg)
