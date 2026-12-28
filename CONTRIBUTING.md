# Adding to the city

## A building

1. **Say which one.** Open a "Claim a building" issue, so that nobody else models the same one. [Some ideas](docs/wanted.md).
2. **Make its folder:** `npm run new -- "address or name"`. It accepts `--name`, `--author` (your GitHub name) and `--front north|east|south|west`,
   for when it guesses the wrong side.
3. **Model it** in `buildings/your-building/model.js`. [The drawing tools](docs/drawing.md) fit on one page, and
   [Maison Saint-Gabriel](buildings/maison-saint-gabriel/model.js) is an example.
4. **Look at it:** `npm run dev`, then `/preview.html?building=your-building`. "Before" shows the plain block, "Drive there" puts you in the car.
5. **Check it:** `npm run check your-building`.
6. **Open a pull request** with a picture of the preview.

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

- **Textures made from Street View, other people's photos, or other games.** Look at photos as much as you like, then draw your own. Say what you looked at in `sources`.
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
