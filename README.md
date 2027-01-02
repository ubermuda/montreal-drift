# Montreal Drift

![Montréal Drift cover showing a white coupe drifting through the snow at dusk with Olympic Stadium in the background](public/montreal-drift-cover.png)

Drift a small car through the whole island of Montreal, at dusk, in the snow. It runs in the browser:
**[play it](https://montreal-drift.pages.dev)** (touchscreen, keyboard or gamepad).

On a phone or tablet, steer with the arrows and hold **Gas** or **Brake**. Slide your thumb from Gas onto **Drift** to keep accelerating through a drift. Slide back for gas alone. Tap the road to show menus. For optional tilt steering, open **Controls** and tap **Enable tilt steering** with the phone held steady. Allow motion access if prompted. Arrows override tilt while held. Toggle tilt off and back on to centre it again. The game processes orientation on your device.

Montreal Drift is heavily inspired by **[Toronto Drift](https://torontodrift.gg)**: the idea, the snowy dusk and the way the car drives.
Go and play it. Our code, models and art are our own, and the people behind Toronto Drift are not involved in this project.

The streets, the outlines and nearly all the heights are real. Most of the buildings are still plain blocks. We want the
island to feel like the actual Montreal, in our own art style, and that takes people who know their street.

[Find a way to contribute](docs/contribute-city.md), from reporting a missing ramp to improving traffic, transit or sound.

## If the graphics stop working

Open **Graphics report** on the pause or startup error screen. After restarting, use **Controls → Graphics report** (**Commandes → Rapport graphique**). The button appears when a report is available. Review the text, then choose **Copy report** to share it yourself or **Clear** to delete it. If copying is blocked, copy the selected text manually.

The browser keeps the latest graphics loss, its recovery status and the latest blocked startup for up to seven days. The report includes browser family, major version, operating system, rendering settings and frame statistics. It excludes addresses, driving inputs and screenshots. Nothing is submitted automatically. If browser storage is unavailable, copy the report before leaving the page.

## Radio

Press **J** or tap **Radio**, then **Play**. **K** starts or stops the selected station, even while driving.
Use **[** and **]** to cycle through four worldwide [Old Forge Radio](https://oldforge.tech/radio/) stations.

- [Global](https://oldforge.tech/radio/old-forge-radio-global.m3u) plays classical music, opera and vintage records from public-domain and CC0 recordings.
- [Piano](https://oldforge.tech/radio/old-forge-radio-piano.m3u) plays solo piano rendered from public-domain scores.
- [Sound System](https://oldforge.tech/radio/old-forge-radio-dub.m3u) plays instrumental dub and drum and bass.
- [Minimal](https://oldforge.tech/radio/old-forge-radio-minimal.m3u) plays microhouse and minimal techno.

Old Forge generates the music on Sound System and Minimal using AI. **Old Forge UK** is for UK listeners only. Expand it to review the restriction. Choosing **Open UK player in a new tab** stops in-game playback and opens the [UK station page](https://radio.oldforge.tech/uk). Outside the UK, that page may return HTTP 451 (unavailable for legal reasons). The four worldwide stations above play in the game.
Close with **Esc** or **×** to resume driving. Restarting or teleporting keeps playback going.

The game connects your browser directly to the station after Play or **K**. Switching between live stations while listening retunes immediately.
The station receives your IP address. The game does not relay, record or store streams.

If a station is offline, retry, change stations or choose **Local files**. Name a playlist and select audio such as MP3, WAV or M4A.
Files stay on your device and work offline after the game loads. Select a track or use **Shuffle**. Each playlist loops.
For files, **K** pauses or resumes and **[** and **]** change tracks. Switching between files and internet radio stops playback.
Reloading clears local playlists and stops audio. Only radio volume is saved. Volume and mute are independent of horns and sirens.
Some phones use hardware volume controls.

## GPS

Press **G** or click **GPS**. Search for an address, street or place. Choose **Navigate** or press Enter to follow a route. Choose **Teleport** to preview a road landing, then **Confirm teleport** to move the car. Check the distance from your pick before confirming. A successful jump ends your route and keeps your settings.

The GPS also finds nearby stores and fuel stops. Try **IGA**, **Provigo**, **A&W**, **Second Cup**, **dépanneur**, **épicerie** or **station-service**. Search **Metro** for both groceries and transit, or choose **Metro stores** or **Métro stations** to narrow the list. Choose **Banks** for branches including caisses, **Caisses** for credit unions or **ATMs** for standalone machines. Try **guichet**, **banque**, **Desjardins** or **RBC**. A brand search includes both branches and machines. Distances are straight-line estimates from your car. Store listings are snapshots and may be out of date.

Use **Pick on map** for any point on the island. Drag to pan, scroll or pinch to zoom, then click or tap. With the map focused, use the arrow keys to pan (hold Shift for small steps), **+** and **−** to zoom, **Home** to fit the island and **Enter** to select the centre. **Back** returns to search. **Escape** cancels. **M** still cycles the driving map.

## Add your building

[Open the Compendium](https://montreal-drift.pages.dev/compendium) or browse the [source lists](docs/landmarks/README.md). Filter by area and choose **More filters → Ready to model** for a starter query. Open a place to check existing work, copy a test command or start a GitHub claim. **Copy link** shares your filters or the selected entry.

Locally, run `npm run dev` and open `/compendium`. Search by place, business, BIXI station or contributor. The business filter covers storefronts, workshops, offices, commercial and industrial sites. Check whether a site is in the game and which details have been confirmed or estimated. Each entry links its sources and credits contributors by role. The inventory covers part of Montréal and includes research leads and individual station entrances. Old registry links still open the same entries. BIXI uses a packaged snapshot until you choose **Check live availability** on a station. That action contacts BIXI and leaves the local inventory unchanged.

[Start with the contributor guide](CONTRIBUTING.md). It covers forks, claims, street blocks and submissions. With [Node](https://nodejs.org) 24 (minimum 22.12), try this from the repository root.

```sh
npm ci
npm run new -- "Bain Schubert" --dry
npm run dev
```

The dry run checks the footprint without creating a model. Open `/preview.html?building=cathedrale-christ-church` at the printed server URL to try an existing model.
Before drawing, [review every requested frontage](CONTRIBUTING.md#review-every-requested-frontage) in real street-level photos. Your pull request must [show at least one photo of the real building](CONTRIBUTING.md#show-the-real-building-in-the-pull-request). Include the [full site topography](CONTRIBUTING.md#include-the-topography-of-every-site), including stairs, ramps and changes in street level.

If you use a coding assistant, give it [AGENTS.md](AGENTS.md), the claimed address or footprint ID and your references.

## Browse the models

With `npm run dev` running, open `/gallery.html` on the local server. Search landmarks and custom buildings by name or address, switch between exterior and street views, and follow **Open in 3D** to the selected entrance. New folders in `buildings/` appear automatically.

## What is where

| | |
|---|---|
| `buildings/` | one folder per building: the place, and the model |
| `textures/` | one folder per texture, for any model to use |
| `src/city/` | the city, the traffic, the GPS |
| `src/` | the car; [how it drives](docs/handling.md) |
| `public/city/`, `tools/map/` | the map, and [how it is made](tools/map/README.md). You never need to rebuild it to add a building |

`npm test` runs the tests, and `npm run check` checks every building and texture.

## Licences

- **Code**, including `src/` and `tools/`: [MIT](LICENSE).
- **Buildings and textures**, everything in `buildings/` and `textures/`: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the author named in each folder.
- **Map data** in `public/city/` is not ours: see [its licences](public/city/LICENSE.md).
