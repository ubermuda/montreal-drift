# Montréal aircraft

The shared `liveAircraft` switch starts off. When enabled, it draws five looping flight legs offline and reports **YUL · simulated routes (estimates)**. They have stable route IDs. There is no schedule, weather routing or tracking of actual flights in this mode.

[Aéroports de Montréal’s procedures](https://www.admtl.com/sites/default/files/climat-sonore_sans%20animation-A.pdf) describe the parallel runways, southwest operations and a three-degree final. [ADM’s runway notice](https://www.admtl.com/sites/default/files/2022/2023-12-01%20-%20Infolettre%20fin%20des%20travaux%20piste%20nord.pdf) describes north arrivals and south departures. We estimate a 24R approach at 76 m/s descending 4 m/s, a climbing 24L departure, a northeast downwind leg and two higher crossings. Coordinates, true headings, heights, speeds and spacing are illustrative. Legs fade at their ends. No airport scenery or map changes are required.

One instanced mesh draws up to 24 generic twinjets. The local metre approximation uses the centre in [central.json](../tools/map/areas/central.json) and subtracts the [7 m river datum](../tools/map/elevation.py). For the short camera range, distant planes stay on their sightline at up to 850 game units. Apparent size is exaggerated beyond 1.15 km and fades from 20 to 24 km. Depth against distant terrain is approximate.

## Optional authorized data

[OpenSky’s terms](https://opensky-network.org/about/terms-of-use) require prior written agreement for operational REST use. Anonymous API availability alone does not authorize game distribution. [Coverage](https://opensky-network.org/about/network) varies by receiver proximity and altitude. Low approaches at YUL may be missing and continuous local coverage is unverified. No provider is contacted or bundled.

After obtaining rights to display and redistribute data, pass a same-origin path and required source attribution to the factory. The host must supply the endpoint. A static build alone cannot collect upstream data. Keep provider authorization and quota handling on the server, share a short-lived cache across clients and check the provider's attribution requirements. The browser avoids third-party CORS dependencies, refuses redirects and sends no credentials or player location.

```js
const layer = createLiveAircraft({ scene, city, traffic, report, camera, scale,
  endpoint: '/api/aircraft', source: providerDisplayName });
layer.setEnabled(params.liveAircraft);
layer.update(car, dt); // each frame, seconds
// layer.dispose() on teardown
```

The server must select airborne passenger flights only, remove personal information, callsigns, registrations and transponder identifiers, and assign an opaque ID stable for one flight. Supply a common observation epoch in Unix milliseconds. Never substitute fetch time for observation time. Example synthetic schema fixture only:

```json
{"updatedAt":1800000000000,"aircraft":[{"id":"leg-1","lat":45.51,"lon":-73.62,"altitude":1200,"heading":44,"speed":110,"climb":0}]}
```

Use decimal degrees, metres above sea level, true track clockwise from north, ground speed in m/s and optional signed climb in m/s. Limit to 24 distinct IDs, 45.2–45.9° N, 74.2–73.2° W, 150–13000 m, 45–320 m/s and ±30 m/s climb.

The client polls every 20 seconds while enabled with an eight-second timeout. It extrapolates straight tracks for at most 45 seconds from observation and reports `live` with attribution and the original timestamp. Empty valid snapshots show empty skies. Failed, malformed, future or stale responses leave the last fresh snapshot in place until expiry, then the whole layer returns to `simulated`. Switching off cancels requests and clears observations. Off and simulated reports have a null timestamp.
