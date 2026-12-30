# The map

The whole island of Montreal, with Île Sainte-Hélène, Île Notre-Dame and its race circuit, and a strip of Longueuil.
The centre (5.75 x 5 km: Old Port to the Plateau, and the two islands) has the detailed buildings; see "The whole island".
Drivable at `/city.html`.

```
tools/map/build.sh                 # rebuild public/city (needs uv)
npx vite --port 5174 --strictPort  # http://localhost:5174/city.html
npm test
```

Page options: `?scale=1.2` stretches the city around the car, `?models` shows the model line-up,
`?x=&z=&heading=` picks a start.

## How it fits together

| Step | File | Knows about |
|---|---|---|
| Area | `areas/central.json` | where, map projection, tile size, district names. `from` is the south-west corner in metres from `centre` |
| Import | `import_osm.py` | OpenStreetMap only; writes a plain description in metres |
| Survey | `survey_dwg.py` | the city's 2020 drawings only; writes measured roofs |
| Laser | `survey_laser.py` | Natural Resources Canada's 2023 laser scan, read over the network |
| Heights | `apply_survey.py` | gives the plain description measured heights and roof steps, and makes streets fit between walls |
| Tiles | `make_tiles.py` | the plain description only |
| Roads | `make_roads.py` | the plain description only; writes the lanes and junctions traffic uses |
| Addresses | `import_addresses.py` | the city's open address data only; writes plain addresses for the whole island |
| GPS | `make_gps.py` | the plain description and plain addresses; writes `gps.json` |
| Game | `src/city/` | tiles, `roads/`, `gps.json` and `overview.json` only |

Another data source means another importer. Another city means another area file.

- One tile is one mesh and one draw call: streets, sidewalks, parks, snowbanks and buildings.
  The ground pieces never overlap, so nothing flickers. The file layout is in `src/city/format.js`.
- The minimap (`src/city/minimap.js`) draws itself from the same tiles, only the part in view. North is up; M shows 7 km around the car, M again the whole island.
- Tiles load ahead of the car and are dropped far behind it (`src/city/stream.js`), so memory stays the same however far you drive.
- There are no textures. `src/city/surface.js` draws walls, windows and snow in the shader.
- Trees, lamps, traffic lights, hydrants, cones, metro signs and parked cars are models built in code
  (`src/city/models.js`) and drawn as copies.
- Tiles also carry street names, named places and building outlines, for the street readout and collisions.

## The whole island

`areas/montreal.json` cuts the island into 51 blocks of 4 x 4 km around `central`. `build.py` fetches and describes each block, makes its
tiles, and skips whatever has not changed; `join.py` then writes the shared files. A full rebuild takes 5 minutes once the
sources are in `data/blocks/` (2.9 GB, not in git, slow to download again).

- **`public/city/outer/` is not in git**: 8,105 tiles, 216 MB. A new clone has only the centre: run `build.sh`, or copy the folder from
  another clone. Without it, `npm run dev` takes missing tiles from the public site (`VITE_TILES` in `.env.development`), so the tiles there and `map.json` here must come from the same build.
- `overview.json`: coast, parks and main streets for the enlarged map. `roads/`: streets for traffic by square km, numbered across
  the island, a street in every square it crosses. Street widths are worked out once for the whole island, so blocks meet.
- Outside the centre a building is one flat block at its laser height; 38,000 of 330,000 have a guessed height. Small low ones get
  house walls (`house` in `surface.js`). Outside Ville-Marie there is no city drawing to take roof shapes from.
- Metres around the car: tiles are fetched within 2000, built within 1000, dropped beyond 1400; street detail fades by 480. The slider "Rendering distance"
  moves the fog from 200 to 2000 and all of these with it (`around` in `city.js`); at 2000 the heaviest view was 4.6 million triangles, 60 fps on an M1 Max. At most one is built or
  dropped per frame. The car is held still if what surrounds it is not built, which in the runs below never happened; after a jump (R from far away) it takes 0.3 s.
- Beyond the detailed streets, `src/city/horizon.js` draws simplified terrain and buildings up to 3.5 km away.
  As the camera climbs from 45 to 180 m elevation, that range grows smoothly to 8 km. Dense live fog hides this layer.
  Each visible 2 km patch uses one draw call. These distant shapes do not affect collision, traffic or the tile budget.
- `src/city/skyline.bin` contains a 50 m coverage mask for low roofs and approximate oriented boxes based on mapped blocks
  of 12 m or taller. Heights inherit survey estimates. Major landmarks have their own meshes. To refresh this file after
  a map update, use a complete, matching set of existing tiles including `outer/`. From the repo root run
  `node tools/map/skyline.mjs /path/to/city > /tmp/skyline.bin && cp /tmp/skyline.bin src/city/skyline.bin`.
  No map rebuild is required. Check the result with `node --test test/horizon.test.js test/landmarks.test.js`.
- Past the last tile lies frozen river, drawn but not drivable.

`roam.mjs [km/h]` flies a loop over the island and reports late frames and missing tiles; `NET=3 CPU=4` slows connection and processor.
Laptop, 260 km/h, 85,000 frames: median 16.7 ms, one over 20 ms, nothing missing before the fog, memory 45 to 85 MB.
Download, gzip: centre 13 MB, roads 3 MB, everything else 127 MB, of which a visit fetches only what is near.

## The look

The reference is a screenshot and a short video of Toronto Drift. Everything here is our own code: no textures, no
downloaded models or fonts.

- `sky.js` sky, clouds, light and falling snow. `surface.js` ground and buildings. `banks.js` swells the tiles' thin
  snow ridges into rounded banks at load. `glow.js` lamp halos and pools of light. `car.js` the car, its lights,
  tracks, powder and lumps of snow. `pixeltext.js` the pixel letters.
- The road is deliberately not Toronto Drift's: flat cut-paper facets and loose flakes, no shine and no fine grain.
- The picture is drawn at one dot per CSS pixel and enlarged without smoothing. `?dots=2` draws it sharp.
- Glow is single additive quads, not a full-screen pass.

`measure.mjs` on an M1 Max, 1440 x 900 window, this look against the previous one, in ms per frame:

| | Before | Now | Now, `?dots=2` |
|---|---|---|---|
| Street views, median / worst | 1.9 / 2.7 | 1.2 / 3.1 | 2.0 / 5.6 |
| Mid-drift, median / worst | 2.3 / 8.1 | 1.9 / 6.1 | 2.5 / 9.2 |

## Landmarks

New buildings go in `buildings/`, one folder each, and need no rebuild: see CONTRIBUTING.md. `src/city/plain.js` leaves their plain block out when a tile
loads, by its place and outline, so a rebuilt map keeps working as long as the outline is the same. `npm run check` says if it is not.
This section is about the older ones, which are part of the map.

`src/city/landmarks.js` holds hand-made models: Marché Bonsecours, the Notre-Dame-de-Bon-Secours chapel, Notre-Dame Basilica,
City Hall, the Mount Royal cross, the Clock Tower, a roof line and searchlight for Place Ville Marie (whose mapped towers stay),
the Sun Life Building, the Bell Centre, Mary Queen of the World, Windsor Station, Habitat 67 and two halls of Place des Arts
(`pelletier`: Salle Wilfrid-Pelletier, `theatre`: Théâtre Maisonneuve). Marché Maisonneuve
is the first one outside the centre; its entry is in `areas/montreal.json`.

`src/city/olympic.js` holds the Olympic Stadium and the Montreal Tower (`stadium`, `olympictower`, also in `areas/montreal.json`). Both share one
origin, the middle of the stadium, given by `at`. Outlines, the shell's curve, the roof and the tower's spine follow the 2023 laser scan;
the underside of the tower, windows, colours and lights are by eye. They have the white fabric roof with its cables, which was
taken down in 2025 (the new one is due by 2028). The stadium stands on a raised plaza the flat ground does not have, so it sits about 4 m lower against the tower.
The Olympic pair uses `hazeMaterial` to fade with the rest of the skyline at the current horizon.

`src/city/viau.js` holds the old Viau biscuit factory (`viau`), both phases of the lofts: fronts from photos, outlines and heights measured. The dates over
its two doorways are real (1867 and 1907), but which one is on which corner is a guess.

`src/city/towers.js` holds 24 big towers, the CHUM and the Ring at Place Ville Marie; `src/city/shape.js` is the tool all of them are modelled with.

- The list is in `areas/central.json`, by OpenStreetMap building number. `make_tiles.py` leaves those buildings out of the tiles, keeps
  their outlines for collisions, and writes place, direction and outline to `map.json`. A rebuild keeps them; it stops if a number is gone.
- Real: outlines, overall heights and the main roof levels (from the city's survey), the cross (31.4 m, arms 11 m) and the Clock Tower's 45 m.
  By eye, from photos: everything finer, the night lighting, which way the cross faces, and the pace of the searchlight.
- Towers have `"heights"` in their entry: `make_tiles.py` then writes their measured blocks to `map.json` ([from, to, outline]), and the model adds
  a skin, a top and lights. A number stretches the blocks to that height, for towers newer than the 2020 survey or measured wrong; 0 keeps the survey.
  Those numbers are from Wikipedia's list of tallest buildings in Montreal. `"with"` adds more buildings to the same model (the CHUM), `"solids"` adds
  outlines that can be hit. Windows are made in the shader (`SKINS`), so a tower costs 80 to 1,000 triangles (Complexe Desjardins 5,000).
- By eye or made up on towers: colours, window patterns, signs, the coloured roof lines of the Tours des Canadiens. The Ring is 25 m across, not 30, because the gap between the mapped buildings is narrower.
- The halls of Place des Arts stand on a raised plaza that the flat ground does not have, so their heights are cut by about 6 m, by eye.
  Habitat 67 is not surveyed: its piles of boxes grow from its real outline, to 33 m. Marché Maisonneuve's outline and heights are estimates.
- One mesh and one draw call each (the searchlight is one more), 150 to 3,200 triangles (Habitat 67: about 5,600; towers: see above). Place Ville Marie uses a simplified tower beyond the detailed tile so its beacon always has support.
- A new landmark needs its names in `LANDMARKS` in `make_gps.py`, so the GPS can find it.
- `y` on a landmark in `map.json` raises it, for when the ground gets hills.

## Stores

Eight invented stores on Sainte-Catherine, from Peel to McGill College: Atchoum, Mou du genou, Café Frette, Ciné Sieste, Tricot Tard,
Gros Bobo, Les Essoufflés and Deux Pieds Gauches. `src/city/stores.js` lays signs and shop fronts over the real walls.

- To add one: a look in `src/city/brands.js` (name, colours, a few general shapes), a place in `areas/central.stores.json` (a point
  on the map and the street it faces), then the last step of `build.sh`, `make_stores.py`, which finds the wall.
- To rename one, change its `name` in `brands.js`. Names are always invented: no real store's name or logo goes on a sign.
- Six cartoony styles share the street (`src/city/storestyles.js`, made of the parts in `toy.js` and the letters in `puffy.js`). `style` in `brands.js` says which store
  gets which, and any store can take any of them. Bodies do not shine by themselves, so the street's light shades them: an earlier set that did looked flat.
- Real: the buildings and their walls. Made up: the names, the shop fronts, the houses, the animals and everything in the windows.
- All of them are three draw calls. Nothing below 3 m sticks out of the wall by more than 40 cm, since collisions do not know about them.

## Collisions

`src/city/solid.js`, plain maths that runs with the physics, 120 times a second.

- The car is a box with rounded corners. A hit trades momentum at the point that touched: shallow scrapes keep most
  of the speed and turn the car along the wall, square hits bounce back, off-centre hits spin it.
- Lamps and trees give way (`GIVES` in `solid.js`). A knock leaves them leaning, trees drop their snow, and damage adds
  up. A lamp snaps from about 45 km/h, a tree from 55 to 85 depending on its size. Snapping costs the car speed: at
  100 km/h about 30 for a lamp and 40 for a tree. What is left on the ground can be driven over. `src/city/wrecks.js` draws all this.
- A hydrant breaks from about 18 km/h and costs about 15 km/h at 100. Its top flies off and water shoots up until R
  (`src/city/geyser.js`; the nearest four are drawn).
- Traffic lights and metro signs stand firm, except against a car on fire (see Heat). Parked cars weigh a bit more than the player's,
  get shoved, and hit walls, poles and each other. R puts them back.
- Cones topple, fly and tumble, and cost the car about 1% of its speed each. A slow nudge only slides them. R stands them up again.
- What a crash adds sits in `pushX`, `pushZ` and `spin` on the car and wears off in a moment. Without contact they are 0
  and the car drives exactly as `physics.js` says; a test compares the two number for number.
- How bouncy and how grippy each surface is: `FEEL`, at the top of the file. These numbers are guesses, tuned by feel.
- `takeHit()` reports the hardest hit (what, where, how hard, which way it faces), for effects and later moves.

## Traffic

`src/city/traffic.js` drives the cars, `src/city/npc.js` draws them and lights the traffic lights. `make_roads.py`, the
last step of `build.sh`, writes `public/city/roads/`, one file per square km; without them there is no traffic.

- Only the 320 m around the player has traffic, so a bigger map costs nothing more. Cars come and go behind the player,
  behind buildings or deep in the fog. "Cars around you" in the sliders sets how many; 0 is an empty city.
- Streets, one-way directions and where the lights stand are real. Lane counts follow the guessed street widths, light
  timing is invented, and turn bans are ignored. Small streets are much quieter and keep one lane a side, to leave room to drift.
- Cars follow the one in front, brake for the player, wrecks and shoved parked cars, and enter a junction only when no
  crossing car is inside and there is room on the far side, which is what keeps them from locking up.
- They never swerve or overtake: behind a wreck or a player parked in their lane, they queue.
- The first touch hands a car to `solid.js`, where it slides like a parked one. Once still, it puts its hazard lights on
  and drives back into its lane. After a hard hit (`WRECKED`), or facing the wrong way, it stays put until out of sight.
- It runs with the physics and rolls its own seeded dice, so the same drive meets the same cars at any frame rate.
- Cars drive on past the edge of the map for 140 m, into the fog.
- Streets too tight for a car in every lane get no traffic; there are 11 such pieces.

## Heat

Pass close to moving cars to fill the Heat meter. Full, the car burns for 8 seconds. `src/city/heat.js` keeps score in the
physics step, `fire.js` draws the flames, `meter.js` the bar. `?fire` lights the car again whenever it goes out, for trying things.
The wheels burn and leave flames on the road (`FLAMES` in `fire.js`). Nine other looks were tried; commit `8acf6a8` has them all.

- A near miss: under 2 m of air, you above 25 km/h, and at least 11 km/h between you. A car waiting at a light pays half, parked
  cars nothing. It is paid once
  the car is behind you, never if you touched it. Closer, faster and in quick succession pays more; three or four in a row light the car.
- Threading: two moving cars passed within half a second, one on each side. Up to 2.4 m of air counts here, so a free middle
  lane does too. It pays 1.5 times what the two passes would.
- Nitro: hold Shift (B or LB on a gamepad). A full meter lasts 3.5 s. It works on fire as well, and burns the fire out 2.5 times as fast.
- A long drift warms the car too, but only up to half. Heat drops slowly after 4 s without either, and a crash costs 13 to 40%.
- On fire, lamps, trees, cones, traffic lights, hydrants and metro signs snap at no cost, and cars are thrown into the air for a few
  percent of your speed. Buildings still stop you and shorten the fire. A near miss gives back up to 3 seconds, never past full; the meter flashes white where it grew. Tracks melt down to the road.
- The main numbers are sliders, under Heat. The rest is at the top of `heat.js`, and `FIRE` in `solid.js`. All are guesses to tune.

## GPS

G opens a search box; the game stands still while it is open. `src/city/gps.js` draws and guides, `gps-worker.js` searches
(`places.js`) and finds the way (`route.js`) on a separate thread. Nothing goes online while playing.

- Addresses are the city's "Adresses ponctuelles" (346,042 on the island, CC BY 4.0), read through the open data site's data API, which
  accepts scripts although its file downloads do not. Only those on the map go into `gps.json`. Places are OpenStreetMap's.
- Search ignores accents, needs no "rue" or "avenue", takes English names and small typing slips, and offers the closest door
  if a number does not exist. The English names are a short list at the top of `places.js`.
- The GPS has its own street network, with the lanes, dead ends and narrow streets that `roads/` leaves out, and does not read it.
  It leaves out streets that run through buildings here and bits not connected to the rest; `make_gps.py` prints them.
- Routes follow one-way streets. Turn bans are not in the data. 11 of 313 streets have no legal way in, because the street that feeds them
  is past the edge of the map or was left out; only then does a route go against a one-way street.
- It guides to the nearest road. Where that is over 60 m from the door, mostly in parks, it says how far is left (the Mount Royal cross: 190 m).
- 26 m off the route for 0.7 s, or driving 45 m back along it, gets a new route, at most every 1.5 s.
- `make_gps.py` needs from the plain description: `area`, `origin`, `streets` (name, kind, oneway, line, sharing exact points where they meet), `places`,
  `metro`, and `buildings` (rings, base, name). New landmarks need a name in its `LANDMARKS`. The race track can be kind `raceway`.

## Real or invented

- Real: streets, building outlines, nearly all heights, roof steps, street trees, traffic light junctions, metro entrances, places.
- Guessed: 1,203 of 22,749 building blocks that no source measured, street widths (from lane counts, narrowed where real walls are closer).
- Invented: lamps, hydrants, parked cars, facade styles, which trees have lights, exact traffic light corners, single trees inside woods.
- Changed on purpose: the river and ponds are frozen and drivable, and so is Chemin Olmsted, a footpath.
- The race circuit (street kind `raceway`) has no sidewalk, hydrants, parked cars or traffic. Its width and striped kerbs are invented.
- Flat: the ground has no slope, not even Mount Royal (the laser file in `data/` has the real ground, 5 to 235 m), because the car's physics is flat too. Bridges and ramps lie on the ground as well.
- The car passes through snowbanks; everything else can be hit (see Collisions).

`shots.mjs` takes screenshots and `measure.mjs` times every street view. Both need `playwright-core`
from outside this project. Map data © OpenStreetMap contributors, ODbL.

## Measured building heights

The city publishes 3D models of Ville-Marie's buildings from 2020
([Bâtiments 3D 2020](https://donnees.montreal.ca/dataset/batiments-3d-2020-maquette-lod2-avec-textures), CC BY 4.0).
The site refuses scripts, so save `vm_2020_dwg_-sans_texture.zip` with a browser, then put it in `data/`
or run `MODELS=/path/to/it tools/map/build.sh`. The result is kept in `data/NAME.survey.npz`; delete that to redo it.
The models only cover Ville-Marie. Elsewhere each building is one flat block at the laser scan's middle height
(Natural Resources Canada, Open Government Licence - Canada).

- The models are far too detailed to draw (1.3 million triangles in one square kilometre), so only heights and flat roof steps are used.
- Their roofs match Natural Resources Canada's 2023 laser scan within about 0.7 m (middle value), with no sideways shift.
- Their ground is about 3.4 m below the street on purpose, so that nothing floats on a slope. `SUNK` corrects it.
- Buildings newer than the models keep the height OpenStreetMap gives them.

## Elevation

The city loads `src/city/montreal.bin` alongside the map. It covers the island and
surrounding tiles at 50 m spacing. Heights are smoothed and relative to a river
datum of 7 m. The file contains 811 × 691 unsigned little-endian 16-bit values
in quarter metres, starting at (-32500, -23000), with x increasing first.

To reproduce the grid from the [Mapzen terrain tile](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N45/N45W074.hgt.gz),
run this from the repository root with the downloaded file.

```sh
uv run --with numpy --with pyproj tools/map/elevation.py N45W074.hgt.gz
```

The [source data](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md)
includes the Canadian Digital Elevation Model from Natural Resources Canada.
Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

- `src/city/elevation.js` samples two planes per grid cell and clips ground faces
  to those planes at tile load. The original CTY1 buffers stay flat for the
  minimap, footprint matching and collision outlines. Window shaders use the
  original local height. Contributed buildings still use local zero at street level.
- `city.land(x, z)` returns the terrain in scaled world metres. `city.street(x, z)`
  includes the upper road where a bridge spans the terrain. Use the former
  for terrain objects and the latter for road markings. A player's deck state
  distinguishes driving over a bridge from crossing beneath it. Grade affects
  acceleration. The handling lot remains flat.
- `src/city/bridge.js` models the Jacques-Cartier span from Montreal to Île
  Sainte-Hélène. The road follows a simplified map centreline with estimated
  heights. The profile is ordered by increasing x. The two ends meet the
  terrain, and the piers have ground-level collision footprints. The trusses
  are decorative. The original lane and GPS graphs remain two-dimensional.
  Other road bridges use the generated profiles below.

Try `/city.html?x=-1300&z=-790&heading=0` near the cross,
`/city.html?x=2090&z=-2336&heading=-1.827` on the bridge, or
`/city.html?x=2230&z=-2020&heading=0` on the ice.

### Generating bridge profiles

`src/city/bridges.json` contains derived OpenStreetMap data © OpenStreetMap
contributors, available under the [ODbL](https://www.openstreetmap.org/copyright).
It ships with the game. Run the following from the repository root after
changing the road network or the terrain grid.

```sh
uv run --with 'shapely>=2.1' --with pyproj python -B tools/map/bridges.py /tmp/bridges.json
```

The argument names the Overpass response cache. A missing file triggers a fresh
query. Reusing the file keeps the same OSM snapshot. This command reads
`public/city/map.json`, `public/city/roads/` and `src/city/montreal.bin`.
It only writes the bridge data and the response cache.

The importer selects [bridge ways](https://wiki.openstreetmap.org/wiki/Key:bridge)
in the road classes used by the game, clips them to map coverage and joins
connected ways. It uses distance along the network to the nearest abutment,
including branch ramps. Each profile point stores
`[x, z, distance to abutment, road width, deck height]` in map metres.
Heights are estimates. OSM [layer](https://wiki.openstreetmap.org/wiki/Key:layer)
describes vertical order. The game allows 6.5 m per level, adds a crown on
long spans and reduces lift near the ends to limit the grade. Short spans
can have little clearance. Complex interchanges may need manual adjustment.

`src/city/crossings.js` indexes deck segments by position. A traffic lane can
use only the spans matched to its road number by centreline overlap. Ground
traffic keeps deck 0 through an underpass. Deck 1 is the custom Jacques-Cartier
span, followed by the generated groups. Vehicle bodies, lights, collision
checks and Heat use the selected deck. These numbers are local to one build.

Try `/city.html?x=2502.83&z=-522.76&heading=-1.088` on Pont de la Concorde
or `/city.html?x=1933&z=-2365&heading=0.52` on Viger below Jacques-Cartier.

Where several paths share one OSM layer in a connected group, the generator
unions their outlines and triangulates the pavement with the profile samples.
Only the exposed perimeter gets rails, with gaps for the approaches. The
renderer and vehicle contact checks in `pavement.js` use the same triangles
and rail edges. Mixed-layer groups retain individual strips to preserve
grade separation. Try the merge on Avenue Pierre-Dupuy at
`/city.html?x=3089&z=-777&heading=-1.78`.
