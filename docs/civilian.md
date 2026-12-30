# Civilian traffic

In the Fleet panel, **Civilian variety** changes the mix on the next spawn. Press R for a fresh sample. At 1 the full mix is enabled. At 0 moving civilian vehicles use the original sedan, SUV and van. Parking uses its own stable mix and the existing curb density control.

The original traffic IDs 0–10 keep their order. Each new type uses part of an existing civilian roll, leaving service frequency controls and the traffic budget intact.

| ID | Type | Model cue |
| --- | --- | --- |
| 11 | hatchback | Short body and rear lip |
| 12 | wagon | Long roof, rails and quarter glass |
| 13 | minivan | Sliding door track and running boards |
| 14 | pickup | Open bed with a patch of snow |
| 15 | crossover | Sloped hatch and dark lower cladding |
| 16 | delivery | Compact raised cargo box and split rear doors |

## Estimates and checks

The [Ville de Montréal transport roadmap, page 4](https://portail-m4s.s3.montreal.ca/pdf/feuille_de_route_-_vers_des_transports_zero_emission_des_2040_0.pdf#page=4) reports that light trucks accounted for 42% of passenger vehicles in the agglomeration in 2021. The default game weights loosely approximate that split with 0.48 for cars and 0.35 for utility vehicles, pickups and vans, excluding service vehicles. Dimensions, mass, individual model shares, colours and curb mix are gameplay estimates. All geometry is drawn in code.

Curb slots retain the map's order and use its variant byte to select a sedan, hatchback, short wagon or compact crossover. These fit the original 4.30 × 1.76 m envelope. The collision body holds the style used by the renderer. One instanced mesh per occupied tile selects the corresponding vertex positions, including after a collision or reset.

Run `node --test test/civilian.test.js` for body bounds, lamp alignment, curb reloads and seeded spawn comparisons. The street views below use the game camera near downtown and the curb rows near `/city.html?x=1625&z=-1375`.

![Snow-covered cars at the curb](civilian-parking.png)
![Pickup with an open bed](civilian-pickup.png)
![Long-roof wagon with roof rails](civilian-wagon.png)
