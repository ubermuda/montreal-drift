# Parc La Fontaine landmarks

![The chalet and the curved approaches at dusk](chalet-du-parc-la-fontaine.png)

The [chalet](https://montreal.ca/lieux/chalet-du-parc-la-fontaine) at 3933 avenue du Parc-La Fontaine follows the 41 corners of `fp:0_10:1ulyk35`. The [architect’s renovation notes](https://www.ekmarchitecture.com/data-projects/1021-lafontaine-eng) describe the terrace. [Images Montréal](https://imtl.org/edifices/Chalet_du_parc_Lafontaine.php?id=4789&im=3) shows the brick grid and projecting central bays. Glazing, colours and the gradients of the curved wings are estimates. Two short stair runs approximate the transition between the landings and sampled terrain. Their position leaves the mapped trees in place.

![Théâtre de Verdure across the upper pond in summer](theatre-de-verdure.png)

The [theatre](https://montreal.ca/lieux/theatre-de-verdure) at 3939 avenue du Parc-La Fontaine replaces `fp:0_10:2ng7sm`. [Lemay’s project photographs](https://lemay.com/projects/theatre-de-verdure/) informed the open stage, dark ribs, white roof and arc of wooden benches. The roof framing, lighting, seating pitch and row count are estimates. Twelve rows represent the seating in aggregate. The pedestrian aisles, stairs and raised stage block cars.

Both renders use the [park terrain and map sources](README.md). The two buildings stream through the building registry. One extra mesh in tile 0_10 covers the seating and steps. Removing the tile releases the three collision rings and its geometry. The game uses the original ground grid if the park supplement is unavailable.

Run `node --test test/park-amenities.test.js` to check the measured outlines, clearances, vehicle collisions and tile removal. With `npm run dev`, open `/preview.html?building=chalet-du-parc-la-fontaine` or `/preview.html?building=theatre-de-verdure`. Zoom out to see the approaches, then select **From the street** or **Drive there**.
