# Plaza stairs

The examples at L’Anneau and the Place des Arts esplanade live in [stairs.js](../src/city/stairs.js). Coordinates are in unscaled game metres. The centre lines come from [OpenStreetMap](https://www.openstreetmap.org/copyright) ways 108457171, 116711268, 116711272, 189448475 and 1242851227. The flights, widths, rails and return slopes are stylised. No tile rebuild is needed.

Add a record to the stairs array with lower and upper endpoints, width, step counts per flight, gap between flights, landing depth and apron length. The optional rise defaults to 0.155 m. Leave space for the shoulders and the apron behind the landing. Verify the approaches are clear of streets and nearby buildings. Keep fixtures clear of the central driving line.

Each run generates a stepped mesh and a continuous height profile for the car. The height function takes the base ground as an argument, so a terrain implementation can sample the same run without raising the underlying tiles. Railings are decorative. This initial implementation loads the five runs with the city. Before scaling to hundreds of sites, index them by map tile.

Run `node --test test/stairs.test.js` and inspect `/preview.html?building=landmark-ring` and `/preview.html?building=place-des-arts`.
