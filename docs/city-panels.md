# GPS, radio and chooser checks

With Vite running, run `node tools/map/check-city-panels.mjs` using the same `PLAYWRIGHT`, `CHROMIUM` and `BASE` settings as [shots.mjs](../tools/map/shots.mjs). Set `SHOTS` to an output directory to capture the browser views. These checks run in Chromium with touch enabled. They cover keyboard selection, focus return, nearby banks, map zoom, teleport preview, guidance, station controls and gallery selection. The radio check mocks live playback and external players, blocks requests to Old Forge and uses empty local file fixtures. Radio screenshots below show the original local playlist flow.

These captures compare the initial game with the panels integrated into the new driving toolbar and gallery. The newer GPS also includes the separately added bank shortcuts.

## Desktop at 1280 × 800

| Before | After |
| --- | --- |
| ![Original GPS](city-panels/1280-search-before.jpg) | ![Compact GPS](city-panels/1280-search.jpg) |
| ![Original radio](city-panels/1280-radio-before.jpg) | ![Local radio](city-panels/1280-radio.jpg) |
| ![Original chooser](city-panels/1280-chooser-before.jpg) | ![Category chooser](city-panels/1280-chooser.jpg) |

## Phone at 390 × 844

| Before | After |
| --- | --- |
| ![Original GPS](city-panels/390-search-before.jpg) | ![Compact GPS](city-panels/390-search.jpg) |
| ![Original radio](city-panels/390-radio-before.jpg) | ![Local radio](city-panels/390-radio.jpg) |
| ![Original chooser](city-panels/390-chooser-before.jpg) | ![Category chooser](city-panels/390-chooser.jpg) |

[Turn guidance on a phone](city-panels/390-guidance.jpg) · [Landscape map at 740 × 360](city-panels/740-map.jpg)

## Old Forge stations

Press **J** and cycle through Global, Piano, Sound System and Minimal with **[** and **]**. UK listeners can open Old Forge UK separately. The simulated check covers all four worldwide streams and checks that reading the UK access notice keeps playback going. Only the explicit external button stops the tuner and opens a new tab. In-game errors use browser media events and the 15 second timeout. A failed stream does not reveal the HTTP status or the listener’s country. Run `node tools/map/check-radio-cors.mjs` with the same browser settings to test playback against silent local fixtures with duplicate CORS headers.

| Before | After |
| --- | --- |
| ![Two external players](city-panels/forge-before.png) | ![Sound System in the station list and UK in a new tab](city-panels/forge-after.png) |
