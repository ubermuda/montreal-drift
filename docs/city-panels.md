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
