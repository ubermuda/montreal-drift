# For coding assistants

Follow the [agent checklist](CONTRIBUTING-agents.md) from checkout through cleanup.

## Git workflow

Before editing files, create your own Git worktree with a new branch based on freshly fetched `origin/main`.
Make all changes and commits in that worktree. Leave the main checkout and other agents’ worktrees untouched.
Open a pull request from your branch targeting `main`.

## Project overview

Montreal Drift is a browser game: three.js, Vite, no framework. Most people who open this repository want to **add one building**. Keep the model in
`buildings/` and any textures in `textures/`. Include the site's terrain and approaches in the same change, using `src/city/` for features outside the footprint. Never touch `public/city/`, and never rebuild the map for it.

## Building and street references

Before modelling, [inspect every requested frontage](CONTRIBUTING.md#review-every-requested-frontage) in Google Street View or comparable real street-level photos. Cover both sides of a street and corner returns. Record links, viewpoints, review dates and available image dates per frontage. Separate visible details from estimates.
Use satellite or aerial views to supplement the required street-level photos when checking rooflines, courtyards, lanes and parking.
If a view is missing, try other angles, dates and sources, then flag gaps and request photos. Keep generic façades unverified. Game screenshots are for QA only.

## Every site contribution

Follow [the topography checklist](CONTRIBUTING.md#include-the-topography-of-every-site) for every building, street, landmark, plaza or other site. Survey all approaches and model every change of level, including stairs, landings, ramps and retaining walls. Reuse existing terrain and [stair runs](docs/stairs.md). Check the joins from above, from the street and by driving the approaches in both directions. Include views, sources and estimates in the pull request.

## "Model the building at this address"

1. [Check for overlap](CONTRIBUTING.md#find-and-claim-a-place), run `npm ci` and try the query with `--dry` first. Then run `npm run new -- "the address or name" --name "Its name" --author their-github-name`. Read what it says: outline, height, which street it faces.
   If the front is wrong, move your starter folder outside the checkout and run it again with `--front north|east|south|west`.
2. Use the street-level references above to match the roofline, storeys, materials, window spacing, entrances and grade.
3. Fill in `address`, `author` and `sources` in `building.json`. Leave `x`, `z`, `turn`, `height`, `outlines` and any `footprint` ID alone: they are measured.
4. Write `model.js` with the tools in [docs/drawing.md](docs/drawing.md). [Maison Saint-Gabriel](buildings/maison-saint-gabriel/model.js) is a good example. Build walls from
   `outline`, so that what you see is what cars hit.
5. Run `npm run check the-folder` until it passes. [Refresh the inventory and close the claim](CONTRIBUTING.md#checks-and-a-pull-request) in the playable model PR.
6. Look at it. Run `npm run dev` and take pictures of `/preview.html?building=the-folder`, from above and with **Street**. Use **Before** and **Drive there** to check the replacement and collisions. The check can't see
   faces that flicker because they share a plane, windows floating off the wall, or a roof inside out. Compare each frontage from the same viewpoint as its real reference. Include the comparison in the pull request.
7. Show the person a picture before opening a pull request.
8. Display at least one [photo of the real building](CONTRIBUTING.md#show-the-real-building-in-the-pull-request) in the pull request, with its credit. Use the person's own, an openly licensed one or one shared with permission, never a Street View screenshot. If you have none, ask the person and keep the pull request a draft.

## Rules

- **Style:** dusk in a snowy winter; flat faces and simple shapes; muted purples, plums and greys; snow on flat tops; warm light from windows. Use the colours in `C` first.
- **Never** make a texture from Street View, reference photos or another game, and never put a real store's name or logo on a sign. Invent a fun name and write it in plain letters of our own.
- A `model.js` only draws: no imports, network, page, clock or random numbers. `chance(x, y, z)` gives the same "random" number every time.
- Aim for 200 to 2,000 triangles; 4,000 is the most. Spend them on the outline against the sky, not on small detail: windows on far sides can be few.
- Keep each pull request to one building or site and its associated topography.

## Working on the game itself

[tools/map/README.md](tools/map/README.md) explains the map, collisions, traffic, Heat and GPS; [docs/handling.md](docs/handling.md) the car. Run `npm test` before you finish.
Buildings are found by `src/city/registry.js`, shown by `buildings.js`, and `plain.js` leaves the plain block out of a tile when it loads.

When adding a tunable gameplay feature, include its sliders in `src/params.js`, grouped by feature. Keep the existing behaviour as the default. Connect the controls to the simulation or rendering code and test the default and a changed value. Label settings that require a reload.
