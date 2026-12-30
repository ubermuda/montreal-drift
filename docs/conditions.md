# Montréal conditions

Press **T** to open Tuning. **Montréal conditions** starts expanded. First visits start at **Winter dusk**, with snow and all live switches off.

- **Sunny Montréal** sets a clear summer midday with dry roads and summer grip. It works offline.
- **Live Montréal** enables all available layers. It uses winter dusk as a fallback.
- **Winter dusk** restores the original snowy streets.

Both offline presets turn off all live feeds. Switch Montréal time and station weather on independently to override the selected light or weather. Your choices persist in this browser. Presets leave car tuning alone, and pasting another player's tuning preserves your conditions.

## Clock and sky

Montréal time uses the device clock and the `America/Toronto` time zone, including daylight saving. Lighting follows an estimate of the sun's direction at 45.50° N, 73.57° W from [NOAA's solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). The estimate uses UTC to avoid jumping at clock changes. The sky and shadows update each minute, including after a background tab resumes. The low sun angle is clamped for shadows, and night keeps some fill light for visibility. The switch works offline.

## Station weather

Data Source: [Environment and Climate Change Canada](https://eccc-msc.github.io/open-data/en/licence/). The [Montréal city page](https://api.weather.gc.ca/collections/citypageweather-realtime/items/qc-147?f=json) reports observations from Montréal-Trudeau (YUL). Only the current condition, temperature and observation timestamp are retained. The game requests the same-origin `/live/weather` endpoint without geolocation, keys, cookies or player coordinates. The [Pages Function](../functions/live/weather.js) fetches a fixed URL without forwarding player headers. The [Cloudflare cache](https://developers.cloudflare.com/workers/reference/how-the-cache-works/) shares the result for ten minutes per host and edge location. Simultaneous cold misses can overlap. Failed reads return a 503 cached for one minute. This uses the existing Pages Functions quota and requires no binding or extra service. Publish with the Functions directory and ensure the [generated routes](https://developers.cloudflare.com/pages/functions/routing/) include `/live/weather`. Vite shares a local response in development and preview. A static-only host without a handler falls back to the selected preset.

The game checks every 15 minutes and shares a small cache across tabs on the same origin when browser storage is available. After a failed check it retries in five minutes. The time and age in Tuning refer to the observation, including when it came from cache. Observations older than two hours, future timestamps, other stations and incomplete responses are rejected. Without a recent sample, the selected preset’s weather returns. The time switch remains independent.

The airport can differ from downtown. Cloud, fog, rain, snow and intensity are artistic estimates from the station description. The estimates are for gameplay only.

Temperature, condition and month give an estimate of snow cover, foliage, road appearance and grip. The grip multiplier applies to the player's usual grip and drift grip without changing saved tuning. Tyre spray, tracks and loose snow scale with the estimated cover. Disabling weather or losing the last usable observation restores the selected preset’s road conditions and grip.

## Other switches

- [Road reports](live-traffic.md) estimate local slowdowns from Québec warnings and work zones. Ordinary traffic continues outside coverage. The timestamp indicates retrieval time.
- STM bus positions require a permitted same-origin snapshot path in `VITE_STM_SNAPSHOT` at build time. This setting is public and must contain no credentials. Without it the switch is disabled and buses remain simulated.
- BIXI displays availability with source and snapshot status. Check the reported age before interpreting counts.
- [YUL aircraft](aircraft.md) use simulated routes. The preset does not connect to a flight tracking service.

The single [Pages routing file](../public/_routes.json) includes `/live/weather`, `/live/traffic` and [the feedback queue and publisher](feedback.md). Build from the project root so Pages finds the handlers alongside the static output.

## Verification

Run `node --test test/conditions.test.js` for deterministic clock, lighting, cache and network tests. With the dev server running, set `BASE` to its origin and `PLAYWRIGHT` to an external playwright-core directory as for [shots.mjs](../tools/map/shots.mjs). Run `node tools/map/check-conditions.mjs` to test the switches in muted Chromium with a failed weather request. Append `--station` for an additional check against the real airport feed. Set `CHROMIUM` to an executable path if necessary.
