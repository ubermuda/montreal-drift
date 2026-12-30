# How the car drives

One car on an empty snowy lot (`npm run dev`, then `/index.html`), tuned against
[Toronto Drift](https://torontodrift.gg).

```
npm install
npm run dev     # http://localhost:5173
npm test
```

Keyboard: W drive, S brake/reverse, A/D steer, Space + turn to drift, R restart, T show/hide sliders, wheel zoom.
Gamepad: RT drive, LT brake/reverse, left stick steer, A or RB drift, Y restart.

## Tuning

Press **T** to open the panel. Search for a setting or expand a group. Use the arrow keys on a focused slider for small changes. The curved arrow restores one setting. Escape clears the search, then closes the panel.

The lot shares handling, camera and tyre effects with the city. Open `/city.html` during development for traffic, parking, collisions, breakables, Heat and nitro. Changes apply as you drive, except curb parking, which is laid out on page load. The frame limit changes rendering only.

The browser saves overrides locally. **Copy values** and **Paste** transfer a complete setup, including the frame limit. **Reset all** restores the defaults on both pages at the same origin.


## Where the default numbers come from

On 2026-12-27 Toronto Drift's starting coupe was driven with scripted key presses in Chrome at 60 fps.
Only what the screen shows was measured: the speed readout and how far the minimap turned.
None of its code or assets was read for this or copied.

| | Toronto Drift |
|---|---|
| Launch | about 52 km/h gained per second up to 61 km/h, then 17 fading to 10 at 148 km/h |
| Brake / coast | about 150 / 36 km/h lost per second |
| Space with no steering | about 120 km/h lost per second |
| Reverse | tops out at 58 km/h |
| Grip turn | about 4.3 °/s per km/h up to 25 km/h, 105 °/s peak, 87 °/s at 110 km/h |
| Drift turn | builds to about 157 °/s in roughly a second |
| Long full-throttle drift | settles at 34 km/h |
| Leaving a drift | the path swings about 30 to 40° further round, then straightens |
| Straight wheel, Space still held | same swing, and brakes to a stop in under a second |
| Camera | about 92° tall view, 8.2 m behind the car (7.7 at 100 km/h), 3.15 m up; same height of view in any window shape |
| Road speed on screen | matches one metre per metre: 100 km/h shown covers 100 km/h of road |
| Switching sides mid-drift | speed holds for half a second, about 88° the other way after one second |

`test/physics.test.js` checks the car against these.

Estimated by eye from screenshots: slide angle (50°), swing-out and recovery times, camera lag.
Guessed: top speed (it was still accelerating at 148), the gamepad drift
and restart buttons, minimum speed to drift. Not measured: analog stick response.

## How it works

- `src/physics.js` is plain maths with no rendering or clock. It runs 120 times a second whatever the frame
  rate, so 30 and 60 fps drive identically. Drawing blends between the last two steps.
- `src/params.js` holds every handling number, with its slider range.
- `src/loop.js`, `input.js`, `panel.js`, `world.js`, `main.js`: step timer, controls, sliders, scene, glue.

The minimap turns with the view, so the measured turn rates may already include some of Toronto Drift's
camera lag. If cornering feels late, lower "Camera lag" first.

The wide view is what makes speed feel right. At 60° with the camera further back the car looked the same
size, but the road moved past 1.8 times slower.

Camera → Closer at speed eases the view up to 1.15 m forward and 0.5 m lower between 20 and 110 km/h. This makes the road edges pass faster on screen without changing the lens or the engine. Set it to zero for the original view. The effect tapers off for cameras already close to the car or the ground.

## Vehicle handling in the city

Use `vehicleStats(name, params)` in `src/city/vehicle-stats.js` with a stable
traffic name or `player`. `KINDS` keeps its original numeric order for the
renderer. Parked cars share the moving vehicle's stats, including the sedan
(`car`), with smaller curb footprints where needed.

These are gameplay estimates for fictional vehicles. The player keeps the
existing timed handling defaults described above and the live slider values.
For comparison, the lookup converts launch and foot braking from km/h per
second to m/s² and expresses grip relative to the default lateral recovery
rate. The player still shifts, drifts and uses nitro as before.

Traffic acceleration and maximum braking are in m/s². Drivers plan stops
before using full braking. Top speed in km/h is a ceiling, so street speeds
and slower STM observations still matter. Grip sets cornering speed and how
quickly a struck vehicle stops sliding. Mass in tonnes controls momentum and
inertia. Sturdiness changes rebound and scales the ordinary 7 m/s change in
velocity that ends a simulated trip. Live buses retain their recovery logic.
The player's sturdiness reduces crash spin. Press T and search for “Player”
to adjust mass or sturdiness while driving.

The optional sixth argument to `traffic.step` is the seasonal surface grip
multiplier (default 1). It scales lateral grip, braking and locked-wheel
sliding. Low traction also limits launch. Player grip comes separately from
`drivingParams()`, so traffic never adjusts the player's sliders.

## Mount Royal jump and gravity

Run `npm run dev` and open the [Mount Royal start](http://localhost:5173/city.html?x=-1550&z=-1090&heading=3.141592653589793). If Vite chooses a different port, keep the path and query on that port. With default tuning, map scale 1 and live settings off, hold **W** from rest without steering or nitro. **R** resets the run. No jump control or special ramp is involved.

In Chromium the car lifted near z = −950 m after 7.53 s at 85.3 km/h. It spent 127 simulation ticks (1.06 s) airborne, peaked 1.37 m above the slope and landed near z = −925 m at 81.3 km/h. These are game measurements on the existing [terrain grid](../tools/map/README.md), not a surveyed jump. The side camera is for inspection only.

![Flying over the Mount Royal slope](gravity/jump.jpg)
![Back on the slope](gravity/landing.jpg)

The player uses a 120 Hz step. Gravity is 9.81 m/s² downwards. The selected bridge or terrain sampler supplies world metres, with the map scale already applied. The speedometer shows horizontal travel in map km/h. Ground covered multiplies engine speed before any sideways collision velocity is added. The readout uses the length of that combined velocity, so it includes reverse and slides but ignores vertical flight, crash separation and teleport jumps. The optional `?scale=1.5` stretches 100 GPS metres into 150 world metres. At that scale, 90 km/h of engine speed with default tuning reads 60 km/h on the map.

At default scale, 90 km/h covers 100 m in four seconds. Frames up to 250 ms run all the physics ticks due. Longer stalls are capped at 30 ticks per frame, so sustained rendering below 4 fps can still slow the simulation. GPS typing and loading pauses do not count as driving time.

A signed grade g contributes −9.81 g / (1 + g²) m/s² in the horizontal travel direction. At low speed on grades over 1.8%, idle downhill motion uses reduced rolling resistance. The handbrake holds a stopped car. The flat handling lot keeps its previous controls.

The model estimates the incoming tangent over the two halves of a 2.6 m wheelbase. Both must agree on slope direction. At a crest the road must fall away faster than 2.2 m/s relative to the car, with over 20 cm of projected clearance after 120 ms. To reject short humps, the road must also be over 20 cm lower on at least one side of the crest, sampled one 120 ms travel distance ahead and behind. On raised road decks where both vertical speeds are within 14% of horizontal speed, the separation threshold rises to 4 m/s to smooth sharp joins between straight profile sections. A sudden gap over 1 m can release the car immediately. These suspension thresholds, the vertical speed limit of 25 m/s and visual body compression up to 10.5 cm are gameplay estimates. This is a single wheel-plane model. Individual wheels do not have independent springs.

In flight the car carries its horizontal motion and follows a ballistic path. Tyre steering, drive, braking, nitro, tyre marks and ground light patches stop until touchdown. Height checks at intervals up to 25 cm along a flight step catch intermediate ridges. Building walls and bridge rails retain the existing horizontal collision model. The deck selector still chooses the road, so this does not simulate collisions with the underside of a bridge.

### Small bumps and steering

Run `node tools/road-crests.mjs` to check 7,906 directed approaches on named street segments at least 25 m long in bundled tiles. This fixed-speed check uses the terrain grid alone and excludes traffic, collision corrections and bridge profiles. It counts approaches with any takeoff. At 60, 90, 120 and 150 km/h the previous filter gave 0, 1, 14 and 27 respectively. The revised filter gave 0, 0, 0 and 5.

In Chromium, starting on Voie Camillien-Houde at (−1642, −632.2), heading 2.5624 radians, with speed set to 120 km/h and W held, the old filter released the tyres for 42 ticks (0.35 s), peaking at 15 cm clearance. The revised filter kept steering and braking available throughout. On the Mount Royal line two metres east of the original start, both runs reached 1.29 m clearance and spent 125 ticks in the main flight before the same 19-tick rebound.

### Landing rebound

The player and traffic measure impact perpendicular to the local road, including how fast the slope rises under the car. The estimated tyre rebound starts above 3.5 m/s of normal impact and returns at most 20% of that speed (4% of normal energy), capped at 1.8 m/s. Tiny hops, abrupt grade changes, collision corrections and deck handoffs suppress rebound. The player can lose horizontal speed at touchdown and never gains it from the spring. A separate damped body spring (estimated 2.9 Hz, damping ratio 0.5) compresses and extends even on soft landings. **R** and GPS clear both motions.

For a clean landing clear of the tree, use the [start two metres east](http://localhost:5173/city.html?x=-1548&z=-1090&heading=3.141592653589793), traffic off, and hold **W** as above. The first touchdown comes after 8.59 s near z = −925.2 m. The tyres regain contact 19 ticks later (0.16 s). The table compares peak body compression and vertical tyre clearance after touchdown in the fixed-step simulation. The old model kept tyres planted on all four runs.

| Run | Previous compression | New compression | New tyre clearance |
| --- | ---: | ---: | ---: |
| Mount Royal | 6.6 cm | 8.1 cm | 3.3 cm |
| Flat drop from 10 cm | 1.9 cm | 2.3 cm | 0 cm |
| Flat drop from 1 m | 5.8 cm | 7.3 cm | 1.3 cm |
| Flat drop from 8 m | 10.5 cm | 9.1 cm | 16.5 cm |

![Tyres just above the Mount Royal slope during rebound](gravity/rebound.jpg)

For the [Saint-Denis underpass test](carrieres.md), both four-second W runs kept deck 0 and stayed grounded beneath des Carrières. Teleporting from flight to Saint-Denis at (−1972, −3215) restored the lower road at 52.585 m and cleared vertical motion and compression in both simulation snapshots. Run `node --test test/contact.test.js test/carrieres.test.js test/teleport.test.js` for the fixed-step, deck and destination checks.

![Northbound below des Carrières](gravity/north.jpg)
![Southbound below des Carrières](gravity/south.jpg)
