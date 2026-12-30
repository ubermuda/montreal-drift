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
