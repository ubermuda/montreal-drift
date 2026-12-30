# René-Lévesque at Robert-Bourassa

[Drive west through the intersection](https://montreal-drift.pages.dev/city.html?x=318&z=-104&heading=2.558). The local equivalent after `npm run dev` is [the same approach on Vite](http://localhost:5173/city.html?x=318&z=-104&heading=2.558).

## Street level and the viaduct

Ville de Montréal lists a permanent signal at this junction in [Feux de circulation, intersection 428](https://donnees.montreal.ca/api/3/action/datastore_search?resource_id=e69f6f40-8241-4f21-b104-b2091d1cf122&q=Robert-Bourassa) (45.501892, −73.567346, CC BY 4.0). The [OpenStreetMap street plan](https://www.openstreetmap.org/#map=18/45.50189/-73.56735) shows the connecting carriageways. The bridge tags immediately west have a physical explanation. [Celada and Picón, 2022, section 2.2](https://www.tunnelcanada.ca/members/documents/2022/papers/SESAQVMUP5UEBKGLJ_Feasibility_analysis_of_a_shunting_tunnel_for_the_REM_de_lEst_project_under_Dorchester_viaduct_-_Celada__Picon_1.pdf#page=3) describe the existing Dorchester structure between Robert-Bourassa and Mansfield. It supports the boulevard over underground commercial space, parking and Central Station tracks. The paper also discusses proposed rail works, which were excluded from this correction.

The [profile generator](../tools/map/bridges.py) estimates 6.5 m of clearance per layer and adds a crown on long spans. Here that produced two extra decks above the existing street, complete with parapets and collision constraints. The local exception in [crossings.js](../src/city/crossings.js) skips registration of just the two Dorchester profiles by their OpenStreetMap way IDs. The source groups and their inventory IDs remain intact. Both the player and traffic use the existing terrain, including its estimated slope. None of the underground levels are newly modelled.

- Westbound ways [385879098](https://www.openstreetmap.org/way/385879098), [455083971](https://www.openstreetmap.org/way/455083971), [1373970257](https://www.openstreetmap.org/way/1373970257).
- Eastbound ways [455083967](https://www.openstreetmap.org/way/455083967), [455083969](https://www.openstreetmap.org/way/455083969), [1373970256](https://www.openstreetmap.org/way/1373970256).

© OpenStreetMap contributors, ODbL. Of the [railway records](rail-tracks.md) with a vertex within 110 map metres of (230, 35), all 17 carry tunnel flags and layer −2. The surface railway renderer skips them. Layer is a stacking order, not a surveyed depth.

## Chromium drive checks

With traffic at zero, hold W from rest. Heights are maximum in-game metres above local terrain, measured before and after the change. All four runs stayed grounded after the change. The default spawn at (183.9, 99.3) also uses street level.

| Approach | x | z | Heading | Seconds | Before | After |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| René-Lévesque westbound | 318 | −104 | 2.558 | 9.25 | 6.72 | 0 |
| René-Lévesque eastbound | 158 | 161 | −0.584 | 9.25 | 6.74 | 0 |
| Robert-Bourassa northbound | 356 | −46 | 0.967 | 4.71 | 0 | 0 |
| Robert-Bourassa southbound | 253 | −102 | −2.236 | 4.71 | 0 | 0 |

The paired views use the same inspection cameras. Run `node --test test/crossings.test.js test/teleport.test.js` to check spawning, traffic, road height, collisions and neighbouring deck behaviour.

| Before | After |
| --- | --- |
| ![Raised carriageways](dorchester/originalangle.jpg) | ![Continuous street](dorchester/afterangle.jpg) |
| ![Wall above sidewalk](dorchester/originalside.jpg) | ![Road beside sidewalk](dorchester/afterside.jpg) |
| ![Parapets from above](dorchester/originaloverview.jpg) | ![Boulevard from above](dorchester/afteroverview.jpg) |
