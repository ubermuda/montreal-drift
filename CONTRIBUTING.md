# Adding to the city

## Review every requested frontage

**Before modelling a specific building or street, inspect Google Street View or comparable street-level photos of each actual frontage.** For a street, cover both sides of the requested segment, including corner returns. Match the storeys, roofline, materials, windows, entrances and changes in grade to what you see.

- Satellite or aerial views can help you trace rooflines, courtyards, back lanes and parking areas. They cannot replace street-level photos.
- Record each address or frontage, source link and viewpoint (camera location and direction). Include the image date when available and the review date. Use `building.json` → `sources` or a linked street survey for a block. Separate observed details from estimates.
- If a view is blocked or missing, try another angle, date or photo source. List any remaining gaps and ask for photos of those façades. Leave generic façades unverified. Maps, descriptions and neighbouring buildings alone cannot establish their appearance.
- Use reference images only for observation. Never turn them into textures. Compare each game screenshot with the real view from the same position and direction. Screenshots are for quality checks only.

## Find and claim a place

Open the [Compendium](https://montreal-drift.pages.dev/compendium) or run `npm run dev` and visit `/compendium`. Search names, addresses, contributor handles or IDs. Filter by category, area and contribution status. A procedural building can already appear in the game and still be ready to model. Use **Copy link** to share a search or open an entry and copy its direct link.

1. **Check the location.** Start with **Ready** and try the starter command with `--dry`. An `fp:` query selects map geometry. Check the footprint and adjacent parts against the real site before drawing. An address can be a sample from a range. **Research** includes unverified leads that may share an address or refer to former buildings. **Site** needs a scope check before work begins.
2. **Check for overlap.** Look for alternate names and nearby entrances. Review **Claimed**, **In game** and **Preview only** entries. Search [open issues and pull requests](https://github.com/ubermuda/montreal-drift/issues?q=is%3Aopen) before you claim anything.
3. **Coordinate on GitHub.** The claim button opens an issue draft. Submit it to announce your plan. Include the Compendium link, location, references and intended scope. For a street or outdoor site, describe the segment or boundaries. To record the claim, open a pull request. For an existing [building or outdoor lead](docs/landmarks/README.md), set its status to **Claimed** and fill in **Owner**. For a generated site, add the entry ID and your GitHub username to [claims.tsv](docs/landmarks/claims.tsv). Use [one method per site](docs/landmarks/registry.md#reserve-work). The Compendium reflects project updates and cannot reserve a site in real time.

## Document the object and its components

Open a Compendium entry to see **Presence** (where the object appears), **Fidelity** (how it was modelled) and **Component accuracy** (what the evidence supports). Use **Copy component link** to share a particular measurement or detail.

- Keep the object and component IDs stable. In [components.json](docs/landmarks/components.json), record dated sources, licences and evidence for each detail. Mark estimates explicitly. Confirm only what the source supports. Leave unsupported details unknown.
- Credit work at the object or component level with the contributor’s existing public handle and documented role. Preserve earlier credits. Keep data-provider attribution with the sources. A reservation alone earns no authorship credit.
- Use the [Compendium data guide](docs/landmarks/compendium.md) for the schema and checks. Review the evidence in the browser, including other tenants or entrances at the same address.
- Real business names belong in sourced Compendium records. Use fictional names and artwork on in-game signs. Treat business and BIXI snapshots as dated observations. Verify the current site and label estimates of entrances and dock positions.

## Include the topography of every site

Every building, street, landmark, plaza, station or other site contribution **must include all of the site's topographical details**. Follow each approach from the adjoining streets and paths to the entrances. For a street, follow both sides along the full segment and through the junctions at each end.

- Check maps, plans and street-level photos for changes in grade. Include slopes, crowns, curbs and curb cuts, embankments, retaining walls, terraces, raised or sunken areas, and differences in level at bridges and underpasses.
- Model every flight of stairs, landing, ramp and handrail. Include alternate approaches such as a side ramp to a raised entrance. Match the direction of the climb, the width, the number of steps and the levels at both ends.
- Reuse the terrain and features already in the game. Add missing details in the same pull request. Keep the measured footprint intact. Put features that extend beyond it in the city scene. See [plaza stairs](docs/stairs.md) for how L’Anneau and Place des Arts pair visible steps with a smooth driving surface.
- Check the site from above and at street level. Drive each accessible approach in both directions. Check that stairs meet their landings, doors meet the ground, and the car follows the visible surface without clipping, floating or hitting invisible walls.

In the pull request, show the approaches and changes in level, cite your references and identify any estimates. If the site is flat, say what you checked. Record building references in `building.json` under `sources` too.

## A building

1. **Claim the building** using the steps above.
2. **Make its folder:** `npm run new -- "address or name"`. It accepts `--name`, `--author` (your GitHub name) and `--front north|east|south|west`,
   for when it guesses the wrong side.
3. **Model it** in `buildings/your-building/model.js`. [The drawing tools](docs/drawing.md) fit on one page, and
   [Maison Saint-Gabriel](buildings/maison-saint-gabriel/model.js) is an example.
4. **Look at it:** `npm run dev`, then `/preview.html?building=your-building`. "Before" shows the plain block, "Drive there" puts you in the car.
5. **Check it:** `npm run check your-building`.
6. **Open a pull request** with the building, its site details and the comparisons below.

## Submission checklist for buildings and streets

- [ ] I recorded [street-level sources](#review-every-requested-frontage), dates and viewpoints for each frontage. I flagged any gaps and requested photos.
- [ ] I included matching game views in the PR and identified verified details, estimates and unverified façades.

A good model takes a few shapes that make people say "that's the one on the corner". It doesn't need every window.

## A texture

Make a folder in `textures/` with:

- `texture.png`: 128 x 128 pixels, and its edges should join up if it repeats;
- `texture.json`: `name`, `metres` (how wide the picture is on a real wall), `author`, `source` (how you made it);
- `glow.png`, if parts of it shine at night: same size, white where it shines, black where it doesn't.

Models use it by its folder name. Send it with a building that uses it, so that we can see it on a wall.
For now, textures only appear on models. The plain blocks draw their own walls.

## What fits the city

- It is always dusk, in winter. Walls are muted purples, plums and greys, snow lies on flat things, and light is warm and comes from windows.
- Flat faces and simple shapes, like cut paper. No bevels, no fine detail smaller than about 10 cm.
- Pixels are welcome: textures are shown without smoothing.

## What we can't take

- **Textures made from reference photos, Street View or other games.** Draw original artwork.
- **Real store names or logos on signs.** Give the shop a fun invented name, in plain letters of our own. Atchoum, our pharmacy, is one.
- **Anything about the people who live there:** names on doors, faces, number plates.
- **Models from elsewhere,** unless you made them.

## The limits

`npm run check` tells you about all of these.

| | |
|---|---|
| Triangles | 4,000 per building |
| Below 2.5 m | nothing more than 60 cm outside the outline, because cars hit the outline |
| Height | close to the measured one; add `"tall"` to `building.json` for a real spire |
| `model.js` | draws, and does nothing else: no imports, no network, no page, no random numbers (use `chance`) |

## Licence

By opening a pull request you say that the work is yours, and that you share buildings and textures under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and code under [MIT](LICENSE). Your name goes in the folder as `author`.

## For whoever merges

A model is code that runs in every player's browser. The check refuses the obvious tricks, but it can't catch all of them. Read `model.js` before merging, and
before running `npm run check` or the preview on your own computer, because both run it.
