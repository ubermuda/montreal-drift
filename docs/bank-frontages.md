# Montréal bank entrances

![Street views at ten branches](bank-frontages/street.jpg)
[The same approaches from above](bank-frontages/above.jpg)

From left to right, the rows show Monk and Petite Italie, Papineau and André-Grasset, Herron and Marché Central, Jean-Talon Ouest and Saint-Laurent, then Pie-IX and Sherbrooke. [Drive to 1601 Sherbrooke Ouest locally](http://localhost:57851/city.html?x=-851.11&z=532.93&heading=2.1499) with `npm run dev -- --port 57851`. This branch is in a bundled tile.

## Evidence and limits

Reviewed 30 December 2026. These 10 street displays include one upgrade to the existing Monk sign. Each uses one published inventory ID. The branch links below supply address evidence, including TD planning offices, bank locators and Desjardins service centres. Services, hours and branding can change. The fictional lettering, colours, estimated display widths, threshold treatments, counters and terminal positions are artistic choices. No institution logos or photographs are used.

The [layout](../src/city/bank-frontages.js) uses © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), [BBBike Montréal](https://download.bbbike.org/osm/bbbike/Montreal/) extract dated 26 December 2026. Projected to EPSG 2950 at the map origin. The wall planes and heights come from the [existing city tiles](../public/city/LICENSE.md). Dimensions are map metres.

| Address evidence | Inventory address | OSM door | OSM building | ATM illustrated |
| --- | --- | --- | --- | --- |
| [Banque Nationale](https://localisateur.bnc.ca/solutions-bancaires/qc/montreal/6800-boul-monk) | 6800 Boulevard Monk | [3013603653](https://www.openstreetmap.org/node/3013603653) | 1051301704 | yes |
| [Desjardins](https://www.desjardins.com/fr/nous-trouver/caisse-desjardins/canadienne-italienne/petite-italie.html) | 6995;6999 Boulevard Saint-Laurent | [11973426372](https://www.openstreetmap.org/node/11973426372) | 1080834525 | yes |
| [Desjardins](https://www.desjardins.com/fr/nous-trouver/caisse-desjardins/canadienne-italienne/papineau.html) | 7390 Avenue Papineau | [9362785648](https://www.openstreetmap.org/node/9362785648) | 1014943663 | — |
| [Desjardins](https://www.desjardins.com/en/find-us/caisse-desjardins/centre-nord-de-montreal/domaine-saint-sulpice.html) | 8955 Avenue André-Grasset | [14429631928](https://www.openstreetmap.org/node/14429631928) | 264165152 | yes |
| [TD](https://financialplanners.td.com/deivis.emini/office-locations.htm) | 890 Chemin Herron | [9799029087](https://www.openstreetmap.org/node/9799029087) | 105466317 | yes |
| [RBC Banque Royale](https://maps.rbcroyalbank.com/QC-MONTREAL-branch-5105) | 8999 Boulevard de l'Acadie | [10729926361](https://www.openstreetmap.org/node/10729926361) | 1153752516 | yes |
| [RBC Banque Royale](https://maps.rbcroyalbank.com/fr/QC-MONTREAL-branch-1891/1000) | 4977 Rue Jean-Talon Ouest | [10779613775](https://www.openstreetmap.org/node/10779613775) | 1159151852 | yes |
| [Banque Scotia](https://locator.scotiabank.com/advisors/business-advisor/dalia1.yakhour) | 7175 Boulevard Saint-Laurent | [12664062607](https://www.openstreetmap.org/node/12664062607) | 1080834926 | — |
| [CIBC](https://locations.cibc.com/qc/montr%C3%A9al/00301) | 4149 Rue Jean-Talon Est | [7227622375](https://www.openstreetmap.org/node/7227622375) | 87545105 | — |
| [BMO](https://branches.bmo.com/fr-ca/qc/montreal/b0172/) | 1601 Rue Sherbrooke Ouest | [4035286986](https://www.openstreetmap.org/node/4035286986) | 340382520 | yes |

Seven doors carry the matching civic number. For CIBC, BMO and Domaine Saint-Sulpice the building has one mapped entrance and the branch node is within 3.1 m of it. Sherbrooke has a tagged sliding door and push button. The door-to-tile projection gaps are under 8 cm, a consistency check between datasets rather than a survey accuracy estimate. At Marché Central the numbered entrance splits the wall into two segments. The renderer requires both halves. The other displays require a single uninterrupted wall in the visible tile. Missing or replaced walls get no sign.

The terminal detail uses the bank node's ATM tag or the RBC locator's machine listing for Jean-Talon. These are illustrative lobby fixtures. They add no separate destinations. Other branches may also have machines. Unresolved office lobbies, ambiguous doors and [105 Sainte-Catherine Ouest](https://localisateur.bnc.ca/solutions-bancaires/qc/montreal/105-rue-ste-catherine-ouest) without a matching visible wall are omitted. [5599 Laurendeau](https://www.portailconstructo.com/actualites/inauguration_centre_hortense_duclos) has evidence of a change in use.

## Street-level review

[Game comparisons from the street-photo viewpoints](bank-frontages/viewpoints.jpg) use the same order as the close-ups. Camera position follows the panorama coordinates where available, or the requested viewpoint at Monk, with the same compass heading, a 90 degree horizontal field of view and an estimated 2.55 m camera height. Trees screen part of the sign at Petite Italie and André-Grasset, and part of the Pie-IX storefront. The close-ups move past obstructions for a second check.

Google Maps street photography was inspected visually on 30 December 2026. The references are links to the viewpoints, which can change as newer imagery appears. No photographs are distributed or used as textures. The game views show original geometry on existing generic buildings. Upper storeys and the surrounding site are outside this storefront treatment.

| View and image date | Visible in the photograph |
| --- | --- |
| [Monk · Aug 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.451050,-73.593238&heading=75&pitch=5&fov=90) | Dark glazed corner portal, pale brick, blue sign strip on the adjoining wall. The game groups the lettering over the corner entrance. |
| [Petite Italie · Oct 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.5334383,-73.615526&heading=33&pitch=5&fov=90) | Light stone piers, continuous green fascia, a short stair with rails up to recessed glazing. The game compresses the recess into shallow relief. |
| [7390 Papineau · May 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.5493853,-73.6103913&heading=212&pitch=5&fov=90) | Pale masonry, dark frames, wide windows and a separate door on the right. The left neighbour has a different address. |
| [André-Grasset · May 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.5579807,-73.6374181&heading=31&pitch=5&fov=90) | Brown brick, dark fascia, glazed entrance behind a landscaped path. Foliage partly screens the door. |
| [Herron · Aug 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.4470559,-73.7451007&heading=169&pitch=5&fov=90) | Green band, pale masonry, three arched window heads, brick base, glass doors on a paved approach. |
| [Marché Central · Oct 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.5326663,-73.6528462&heading=203&pitch=5&fov=90) | Long low canopy and glass doors in a light surround facing parking. Cars obscure part of the threshold. |
| [Jean-Talon Ouest · Oct 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.4969607,-73.6499583&heading=311&pitch=5&fov=90) | Dark sign band, light vertical piers, glass doors and privacy film. |
| [7175 Saint-Laurent · Oct 2024](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.5344456,-73.6177145&heading=33&pitch=5&fov=90) | Red vertical panels over the left entry, pale piers and glazing to the right. |
| [Pie-IX · Jul 2021](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.5674498,-73.5905411&heading=301&pitch=5&fov=90) | Low cream shopping strip, red sign above the end bay. The tree partially hides the entrance. |
| [Sherbrooke · Aug 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.4965327,-73.5821214&heading=237&pitch=5&fov=90) | SIRR – Ville de Montréal panorama. Pale stone, blue band, narrow vertical windows, clock over the door, front stair and right-hand ramp. The [October 2018 view](https://www.google.com/maps/@?api=1&map_action=pano&pano=N8L8p3crSxT11PIRCBoIRw&heading=237&pitch=5) shows the stair and rails more clearly. |

The photo review excluded 8457 Papineau (shared office), 595 Henri-Bourassa Est (residential view), Westminster (door hidden by trees) and 370 Jean-Talon Est (sign and mapped door offset). They receive no model here.

## Approaches and verification

The largest elevation difference along a display is 43 cm at Sherbrooke in the existing game grid. Bases follow that grid. Petite Italie and Sherbrooke use estimated three- and four-riser flights, respectively, with landings, rails and a short return ramp on the uphill side at Sherbrooke. Their widths, rise, projection, landing height, ramp grade and rail locations are estimates from perspective views. The other thresholds are modelled flush. Individual kerbs, private landscaping, rear entrances and indoor levels have not been surveyed.

The shallow wall relief projects at most 40 cm below 3 m and 50 cm above. Each raised entry adds one small pedestrian mesh with its own solid footprint and snow clearance. It unloads with the storefront batch. No runtime photo, network service or new map layer is needed. Outer tiles still depend on the normal map cache or host.

Checked all ten models in game at street level and from above. Ran 12 m parallel collision passes at 18 km/h in both directions. Eight approaches cleared at 7 m from the façade, Sherbrooke at 9 m and Pie-IX at 13 m. These are clearance probes, not legal driving directions. Run `node --test test/bank-frontages.test.js` for IDs, lettering, dimensions, visibility, collision and terrain. Set `STOREFRONT_TILE_ROOT` to a complete local city cache for all ten wall checks.
