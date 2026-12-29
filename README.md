# Montreal Drift

Drift a small car through the whole island of Montreal, at dusk, in the snow. It runs in the browser:
**[play it](https://montreal-drift.pages.dev)** (keyboard or gamepad).

Montreal Drift is heavily inspired by **[Toronto Drift](https://torontodrift.gg)**: the idea, the snowy dusk and the way the car drives.
Go and play it. Our code, models and art are our own, and the people behind Toronto Drift are not involved in this project.

The streets, the outlines and nearly all the heights are real. Most of the buildings are still plain blocks. We want the
island to feel like the actual Montreal, in our own art style, and that takes people who know their street.

## Add your building

[Pick a Montréal landmark](docs/landmarks/README.md) to model. Start with a verified map query, check existing models, or claim a building in your neighbourhood.

You need [Node](https://nodejs.org) 22 or newer. There is no big download: the map comes in as you look at it.

```
npm install
npm run new -- "2146 place Dublin" --name "Maison Saint-Gabriel"
npm run dev
```

The second command finds the building on the map and makes a folder with its measured outline and height. The page it names
shows your model in its real street and changes as you save. Include the [full site topography](CONTRIBUTING.md#include-the-topography-of-every-site), including stairs, ramps and changes in street level.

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
