# Montreal Drift

Drift a small car through the whole island of Montreal, at dusk, in the snow. It runs in the browser:
**[play it](https://montreal-drift.pages.dev)** (keyboard or gamepad).

Montreal Drift is heavily inspired by **[Toronto Drift](https://torontodrift.gg)**: the idea, the snowy dusk and the way the car drives.
Go and play it. Our code, models and art are our own, and the people behind Toronto Drift are not involved in this project.

The streets, the outlines and nearly all the heights are real. Most of the buildings are still plain blocks. We want the
island to feel like the actual Montreal, in our own art style, and that takes people who know their street.

## Play your own audio

In the city, press **J** or tap **Radio**. Name a station after a genre or playlist, choose one or more local audio files, then press **Play**.
Use **+ New** for another station. Switch stations with the top menu, pick a track with the lower menu, or turn on **Shuffle**.
Driving pauses while the radio is open. Close it with **Esc** or **×** to drive while listening.

While driving, **K** plays or pauses and **[** and **]** change tracks. Each station loops. Restarting or teleporting keeps playback going.
Radio volume and mute are independent of horns and sirens. Volume is also in the tuning panel. Some phones use hardware volume controls.

Audio stays on your device. The radio works offline once the game has loaded. It accepts local audio such as MP3, WAV and M4A,
subject to browser support. It reads no playlist links or remote streams. Removing a station leaves your files intact.
Reloading clears all stations and playback. Only the radio volume is saved with your settings.

## GPS

Press **G** or click **GPS**. Search for an address, street or place. Choose **Navigate** or press Enter to follow a route. Choose **Teleport** to preview a road landing, then **Confirm teleport** to move the car. Check the distance from your pick before confirming. A successful jump ends your route and keeps your settings.

The GPS also finds nearby stores and fuel stops. Try **IGA**, **Provigo**, **A&W**, **Second Cup**, **dépanneur**, **épicerie** or **station-service**. Search **Metro** for both groceries and transit, or choose **Metro stores** or **Métro stations** to narrow the list. Choose **Banks** for branches including caisses, **Caisses** for credit unions or **ATMs** for standalone machines. Try **guichet**, **banque**, **Desjardins** or **RBC**. A brand search includes both branches and machines. Distances are straight-line estimates from your car. Store listings are snapshots and may be out of date.

Use **Pick on map** for any point on the island. Drag to pan, scroll or pinch to zoom, then click or tap. With the map focused, use the arrow keys to pan (hold Shift for small steps), **+** and **−** to zoom, **Home** to fit the island and **Enter** to select the centre. **Back** returns to search. **Escape** cancels. **M** still cycles the driving map.

## Add your building

[Open the Compendium](https://montreal-drift.pages.dev/compendium) or browse the [source lists](docs/landmarks/README.md). Filter by area and choose **Ready** for a starter query. Open a place to check existing work, copy a test command or start a GitHub claim. **Copy link** shares your filters or the selected entry.

Locally, run `npm run dev` and open `/compendium`. Search by place, business, BIXI station or contributor. The business filter covers storefronts, workshops, offices, commercial and industrial sites. Check whether a site is in the game and which details have been confirmed or estimated. Each entry links its sources and credits contributors by role. The inventory covers part of Montréal and includes research leads and individual station entrances. Old registry links still open the same entries. BIXI uses a packaged snapshot until you choose **Check live availability** on a station. That action contacts BIXI and leaves the local inventory unchanged.

You need [Node](https://nodejs.org) 22 or newer. There is no big download: the map comes in as you look at it.

```
npm install
npm run new -- "Bain Schubert" --name "Bain Schubert"
npm run dev
```

The second command finds the building on the map and makes a folder with its measured outline and height. The page it names
shows your model in its real street and changes as you save. Before drawing, [review every requested frontage](CONTRIBUTING.md#review-every-requested-frontage) in real street-level photos. Include the [full site topography](CONTRIBUTING.md#include-the-topography-of-every-site), including stairs, ramps and changes in street level.

You don't have to write the model yourself. Open this folder in Claude Code or another coding assistant and say
"model the building at 2146 place Dublin". [AGENTS.md](AGENTS.md) tells it how.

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
