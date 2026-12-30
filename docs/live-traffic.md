# Road reports and estimated congestion

The optional traffic layer uses two Québec Ministère des Transports et de la Mobilité durable (MTMD) datasets via Données Québec, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- [Avertissement routier](https://www.donneesquebec.ca/recherche/dataset/avertissement-routier) covers incidents, road or bridge closures and other restrictions. The WFS layer is `evenements`.
- [Travaux routiers](https://www.donneesquebec.ca/recherche/dataset/travaux-routiers) covers construction restrictions on ministry roads. The WFS layer is `chantiers_mtmdet`.

The server filters the published GeoJSON lines to the Montréal area and converts longitude and latitude to game metres using EPSG:2950 and the rounded map origin. It retains source IDs prefixed with `mtmd:warning:` or `mtmd:works:`. Work windows use Montréal local time. Daily lane schedules in free text, direction, and separate decks are unresolved.

**There are no observed speeds or vehicle counts in this layer.** The city publishes [historical travel times](https://donnees.montreal.ca/dataset/temps-de-parcours-sur-des-segments-routiers-historique). The JSON link in its [CIFS catalogue](https://donnees.montreal.ca/dataset/entraves-circulation) returned HTTP 404 during testing on 2026-12-30 UTC. Neither source drives this feature.

A reported warning reduces target cruise speed by up to 50%, a work zone by up to 30%. Both are gameplay estimates. The strongest effect fades linearly to zero over 100 m from samples spaced at most 20 m apart. Nearby parallel or crossing roads may also slow. A closure never blocks a lane, reroutes GPS or changes collisions. Cars outside the influence area use ordinary simulation. Sampling happens once per snapshot and the simulation checks one grid cell per driving decision.

## Integration

Session wiring can lazy-import `createLiveTraffic({ traffic, report })` from `src/city/live-traffic.js`. Call `setEnabled(true)` only after opt-in, `update(car, dt)` each frame, and `setEnabled(false)` on disable or teardown. The module reports `{ state, message, updatedAt }` with states `off`, `loading`, `estimated` and `offline`. A timestamp in milliseconds records retrieval from MTMD. It says nothing about when an incident began or was last verified. Disabled clients make no requests.

## Serving the snapshot

The existing Cloudflare Pages project can serve `GET /live/traffic` from `functions/live/traffic.js`. Include the repository's Functions directory when publishing from the project root and check that generated [Pages routes](https://developers.cloudflare.com/pages/functions/routing/) include the endpoint. Static dist-only hosting lacks this route. No key, binding, scheduler or additional service is required. Function invocations count toward the Pages Functions quota. The browser only needs same-origin access. The function issues fixed public GETs without player data or credentials. No upstream browser CORS grant is assumed.

The [Cloudflare Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) shares each host's result within an edge location for five minutes, ignoring query strings. Cold misses can overlap. Failures return 503 cached for one minute. The client polls every five minutes and abandons a request after ten seconds. A failed refresh keeps the last valid estimate until 15 minutes after retrieval. Missing, expired or invalid data with no usable snapshot restores ordinary traffic. Work effects also end at the published end time.

For a local check after npm ci and npm run build, run `npx wrangler pages dev dist --port 8947 --compatibility-date 2026-01-01` from the repository root. Request `http://localhost:8947/live/traffic` twice and check for the same `updatedAt`. Plain Vite serves no Functions. To test with Vite, save one response in `public/traffic-sample.json` temporarily and start Vite with `VITE_TRAFFIC_URL=/traffic-sample.json`. Never commit the sample. The URL is public build configuration and must contain no secrets. Run `node --test test/live-traffic.test.js test/traffic-feed.test.js` for offline fixtures.
