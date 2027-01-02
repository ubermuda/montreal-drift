# Adding to the city

Working with a coding agent? Follow the [agent checklist](CONTRIBUTING-agents.md) from checkout through cleanup.

[Choose a task anywhere in the city](docs/contribute-city.md) for examples, focused tests and ways to help without coding.

First time here? [Try a model locally](#try-a-model-locally), then [find and claim a place](#find-and-claim-a-place).
Choose [one building](#a-building), [a street block](#a-street-block), [a texture](#a-texture) or [a game change](#a-game-change).
Finish with [checks and a pull request](#checks-and-a-pull-request).

## Businesses and storefronts

[Find, add or correct a business](docs/businesses.md) before drawing its sign. Check the existing branch ID, address and unit. A shop can share a building or move while the walls stay put. Keep public names in the Compendium and GPS. For a visible storefront, review the actual entrance at street level and invent a fictional sign in plain letters.

## Review every requested frontage

**Before modelling a specific building or street, inspect Google Street View or comparable street-level photos of each actual frontage.** For a street, cover both sides of the requested segment, including corner returns. Match the storeys, roofline, materials, windows, entrances and changes in grade to what you see.

- Satellite or aerial views can help you trace rooflines, courtyards, back lanes and parking areas. They cannot replace street-level photos.
- Record each address or frontage, source link and viewpoint (camera location and direction). Include the image date when available and the review date. Use `building.json` → `sources` or a linked street survey for a block. Separate observed details from estimates.
- If a view is blocked or missing, try another angle, date or photo source. List any remaining gaps and ask for photos of those façades. Leave generic façades unverified. Maps, descriptions and neighbouring buildings alone cannot establish their appearance.
- Use reference images only for observation. Never turn them into textures. Compare each game screenshot with the real view from the same position and direction. Screenshots are for quality checks only.

## Show the real building in the pull request

**Every pull request that adds or remodels a building must include at least one photo of the real building**, displayed in the description under **Reference photos**. A link alone is not enough. Claim-only pull requests don't need one.

- Show the main frontage clearly enough to compare it with the game view. Add photos of other frontages when you have them.
- Use a photo you took, one shared under an open licence such as those on [Wikimedia Commons](https://commons.wikimedia.org/), or one you have permission to publish. Give the photographer, the source or licence, the viewpoint, and the date if known.
- Link Google Street View as usual, but don't upload screenshots of it. They don't count as the photo.
- Crop or blur faces, number plates and residents’ names before uploading.
- Drag the photo into the description on GitHub. Don't commit it to the repository or turn it into a texture.

No photo you can share? Ask for one in the claim issue and keep the pull request as a draft until you have it.

## Try a model locally

Install Git and Node.js with npm (Node 24 like CI, minimum 22.12). Use a browser with WebGL 2.
To contribute without write access, [fork the repository](https://github.com/ubermuda/montreal-drift/fork) on GitHub.
Replace `YOUR-HANDLE` with your username, then run these commands in a terminal.

```sh
git clone https://github.com/YOUR-HANDLE/montreal-drift.git
cd montreal-drift
git switch -c claim-my-site
```

Coding assistants using a shared clone must [create a separate worktree and branch](CLAUDE.md#git-workflow) from the latest `origin/main`. Run everything below from your own checkout’s root.

```sh
npm ci
npm run check cathedrale-christ-church
npm run dev
```

Leave the server running and open `/preview.html?building=cathedrale-christ-church` at the local URL it prints. Try **Before** to see the original block, **Street** for ground level and **Drive there** to enter the game. The preview shows the cathedral’s measured map height (46.2 m). The checker reports the top of the model including its spire (70 m).

Try a lookup in a second terminal from the same folder.

```sh
npm run new -- "Bain Schubert" --dry
```

Expect five corners and a height of 9 m while the site remains available. This creates no building and reserves nothing. Outer areas may need internet access. Even a dry run by name or address can automatically cache ignored tiles. Never edit or commit `public/city/` or rebuild the map.

## Find and claim a place

Open the [Compendium](https://montreal-drift.pages.dev/compendium) or run `npm run dev` and visit `/compendium`. Search names, addresses, contributor handles or IDs. Filter by category, area and contribution status. A procedural building can already appear in the game and still be ready to model. Use **Copy link** to share a search or open an entry and copy its direct link.

1. **Check the location.** Choose **More filters → Ready to model**, then open an entry and expand **Contribute**. Try the starter command with `--dry`. An `fp:` query selects map geometry. Check the footprint and adjacent parts against the real site before drawing. An address can be a sample from a range. Unverified leads may share an address or refer to former buildings.
2. **Check for overlap.** Look for alternate names and nearby entrances. Clear the filters and review existing models and previews. Use **More filters → Claimed** to check reservations. Search [open issues and pull requests](https://github.com/ubermuda/montreal-drift/issues?q=is%3Aopen) before you claim anything.
3. **Announce your plan.** Under **Contribute**, **Claim on GitHub** opens a building form. **Discuss site** opens a free-text draft. Submit the issue with the Compendium link, location, references, intended scope and who will do the work. A draft reserves nothing.
4. **Record the claim.** Use [one method per site](docs/landmarks/registry.md#reserve-work). The Compendium reflects merged updates.

   | What you found | Edit on `claim-my-site` |
   | --- | --- |
   | [Building](docs/landmarks/buildings.tsv) or [outdoor lead](docs/landmarks/outdoors.tsv) | Set **Status** to **Claimed** and **Owner** to your GitHub username |
   | Generated site | Append the exact ID and your GitHub username separated by a tab in [claims.tsv](docs/landmarks/claims.tsv) |
   | Part of a street | Give both cross streets in the issue. Claim the individual leads or footprints above. A street ID covers the whole street |

**Keep the claim and the model separate.** On `claim-my-site`, commit just the tracker edit and [open the claim PR](#checks-and-a-pull-request). Once it merges, start a fresh model branch. In a fork, use GitHub’s **Sync fork** on `main`, then run the commands below. For an unclaimed game change, skip the claim PR and use a descriptive branch name.

```sh
git fetch origin main
git switch -c model-my-site origin/main
```

Finish the claim [in the model PR](#checks-and-a-pull-request). If you stop early, release the claim and restore the previous status.

## A building

After claiming and [reviewing the real façades](#review-every-requested-frontage), substitute your query, name and GitHub handle in this example.

```sh
npm run new -- "3950 Boulevard Saint-Laurent" --name "Bain Schubert" --author YOUR-HANDLE
```

1. Check the reported dimensions and facing street. If the front is wrong, move your starter folder outside the checkout and rerun with e.g. `--front east` (north, east, south or west). If the site is covered, check existing work before proceeding.
2. In `buildings/bain-schubert/building.json` fill in `address`, `author` and `sources` (an array of strings). Empty fields fail the check. Keep `x`, `z`, `turn`, `height`, `outlines` and any `footprint` ID unchanged.
3. Replace the starter in `model.js`. Build walls from `outline` so collisions line up. Start with the silhouette, entrances and window rhythm. See the [drawing tools](docs/drawing.md), [Maison Saint-Gabriel](buildings/maison-saint-gabriel/model.js) and [limits](#the-limits). Include [site topography](#include-the-topography-of-every-site).
4. Run `npm run check bain-schubert` and open `/preview.html?building=bain-schubert`. Replace `bain-schubert` in both with the folder name the tool printed. The game discovers models automatically. Check in the car too. A **Preview only** entry appears outside the driving map.

## A street block

1. Agree on endpoints and split long streets into blocks in the issue. Survey both sides, corner returns, junctions and alley mouths. Use the [Rue Panet survey](docs/panet/survey.md) as a format for dated views and comparisons.
2. Match each building to its footprint. A street name alone cannot start a model. Try `npm run new -- "fp:0_0:1z0fouy" --dry` with each actual Compendium ID. Check adjoining parts before starting another folder. Several addresses can share one building.
3. Follow [the building steps](#a-building) once per distinct building. Keep each PR to one building or agreed site with its terrain. Coordinate shared block features in a linked change so adjoining models meet at the same level.
4. Trace alleys through to their exits, as in the [Viau survey](docs/viau/survey.md). Check surfaces, gradients, access, steps and walls. Drive the full block and accessible alleys both ways, checking transitions at each end.

## Include the topography of every site

Every building, street, landmark, plaza, station or other site contribution **must include all of the site's topographical details**. Follow each approach from the adjoining streets and paths to the entrances. For a street, follow both sides along the full segment and through the junctions at each end.

- Check maps, plans and street-level photos for changes in grade. Include slopes, crowns, curbs and curb cuts, embankments, retaining walls, terraces, raised or sunken areas, and differences in level at bridges and underpasses.
- Model every flight of stairs, landing, ramp and handrail. Include alternate approaches such as a side ramp to a raised entrance. Match the direction of the climb, the width, the number of steps and the levels at both ends.
- Reuse the terrain and features already in the game. Add missing details in the same pull request. Keep the measured footprint intact. Put features that extend beyond it in the city scene. See [plaza stairs](docs/stairs.md) for how L’Anneau and Place des Arts pair visible steps with a smooth driving surface.
- Check the site from above and at street level. Drive each accessible approach in both directions. Check that stairs meet their landings, doors meet the ground, and the car follows the visible surface without clipping, floating or hitting invisible walls.

In the pull request, show the approaches and changes in level, cite your references and identify any estimates. If the site is flat, say what you checked. Record building references in `building.json` under `sources` too.

## Document the object and its components

Open a Compendium entry and expand **Sources and details** to see the evidence and estimates for each part. Use **Copy component link** to share a particular measurement or detail.

- Keep the object and component IDs stable. In [components.json](docs/landmarks/components.json), record dated sources, licences and evidence for each detail. Mark estimates explicitly. Confirm only what the source supports. Leave unsupported details unknown.
- Credit work at the object or component level with the contributor’s existing public handle and documented role. Preserve earlier credits. Keep data-provider attribution with the sources. A reservation alone earns no authorship credit.
- Use the [Compendium data guide](docs/landmarks/compendium.md) for the schema and checks. Review the evidence in the browser, including other tenants or entrances at the same address.
- Real business names belong in sourced Compendium records. Use fictional names and artwork on in-game signs. Treat business and BIXI snapshots as dated observations. Verify the current site and label estimates of entrances and dock positions.

## A texture

Create `textures/your-pattern/` with these files.

- `texture.png`, 128 × 128 pixels with matching edges if it repeats. Each PNG must be at most 64,000 bytes.
- `texture.json` with `name`, `metres` (width on the wall from 0.5 to 30), `author` and `source` (how you drew it).
- Optional `glow.png` of the same dimensions, white where it shines and black elsewhere.

Use the folder name with [`s.paper` or `s.picture`](docs/drawing.md#with-textures). Submit it with a model and show the result on the wall. Plain blocks draw their own walls.

## A game change

Start with the [city systems](tools/map/README.md) or [car handling](docs/handling.md). Describe how to reproduce the issue, add a focused test and try the change in the browser. For tunable features group sliders in `src/params.js`, preserve current defaults, label reloads and test both default and changed values.

## Checks and a pull request

**When adding a playable model**, include the [inventory update](docs/landmarks/README.md#start-here) in the model PR. Remove any generated claim. For matching leads set **Status** to **In game**, clear **Owner** and enter the folder name in **Preview slug**. Run `node tools/landmarks.mjs` and include the refreshed `docs/landmarks/models.tsv`. Verify with `node tools/landmarks.mjs --check`.

If the registry test reports a **Ready** query such as Bain Schubert, check whether your new model replaced that starter. For local practice, move the temporary folder outside `buildings/` before the full tests. Leave shared claims alone.

Run the full checks from the root. Like the starter, the building check may need network access to cache outer tiles. CI also builds the site with `tools/site.sh`.

```sh
npm run check
npm test
npm run build
```

Review `git status --short`. Stage only your files, for example `git add docs/landmarks/buildings.tsv` for a building lead claim or `git add buildings/bain-schubert` for the model folder. Check `git diff --cached`, then commit and push with a message describing your own change.

```sh
git commit -m "Model Bain Schubert"
git push -u origin HEAD
```

On GitHub open a pull request from your branch to `ubermuda/montreal-drift` → `main`. Use the [PR template](.github/pull_request_template.md) to link your issue, summarize the change and report test results. For a building, [show at least one photo of the real one](#show-the-real-building-in-the-pull-request). For a site, include a tested preview link or local starting point and compare game views from the same camera before and after. Production shows the change only after merge and deployment. For other changes, remove the site section and attach screenshots if the change is visible.

## Submission checklist for buildings and streets

- [ ] I recorded [street-level sources](#review-every-requested-frontage), dates and viewpoints for each frontage. I flagged any gaps and requested photos.
- [ ] For a building, I displayed at least one [photo of the real one](#show-the-real-building-in-the-pull-request) in the PR, with its credit and source or licence.
- [ ] I included matching game views in the PR and identified verified details, estimates and unverified façades.
- [ ] I checked **Before**, overhead and **Street** for flicker, floating details and missing faces. I used **Drive there** to verify the replacement and collisions.
- [ ] I included the site terrain and drove the accessible approaches and alleys both ways. I showed changes in level or explained how I checked a flat site.
- [ ] I checked ownership, credits, privacy, the licence below and any outstanding claims.

## What fits the city

- It is always dusk, in winter. Walls are muted purples, plums and greys, snow lies on flat things, and light is warm and comes from windows.
- Flat faces and simple shapes, like cut paper. No bevels, no fine detail smaller than about 10 cm.
- Pixels are welcome: textures are shown without smoothing.

## What we can't take

- **Textures made from reference photos, Street View or other games.** Draw original artwork.
- **Real store names or logos on signs.** Give the shop a fun invented name, in plain letters of our own. Atchoum, our pharmacy, is one.
- **Anything about the people who live there:** names on doors, faces, number plates.
- **Models from elsewhere,** unless you made them.

Ask the photographer for permission before sharing supplied photos. Beyond the [required building photo](#show-the-real-building-in-the-pull-request), prefer links and your own game screenshots. Keep personal details out of uploads and cite any data providers.

## The limits

| Check | Limit |
|---|---|
| Triangles | Aim for 200–2,000 per building, maximum 4,000 |
| Geometry | Above ground, at most 60 cm outside the outline below 2.5 m and 4 m elsewhere |
| Height | Stay close to the measured height. For a real spire, give `tall` in metres in `building.json` and cite the source |
| `model.js` | 60,000 bytes. Draw only. No imports, network, page, clock or random numbers. Use `chance(x, y, z)` |

## Licence

By opening a pull request you say that the work is yours, and that you share buildings and textures under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and code under [MIT](LICENSE). Your name goes in the folder as `author`.

## For whoever merges

A model is code that runs in every player's browser. The check refuses the obvious tricks, but it can't catch all of them. Read `model.js` before merging, and
before running `npm run check` or the preview on your own computer, because both run it.
