# What would you like to improve?

[Buildings and businesses](#buildings-and-businesses) · [Roads and public spaces](#roads-and-public-spaces) · [Bikes and transport](#bikes-and-transport) · [Driving and sound](#driving-and-sound) · [Maps, menus and data](#maps-menus-and-data)

## Share local knowledge without coding

1. Find the place in the [Compendium](https://montreal-drift.pages.dev/compendium), copy its link and check existing discussions.
2. Choose **Discuss site** or **Claim on GitHub**. For a missing place, [open an issue](https://github.com/ubermuda/montreal-drift/issues/new). GitHub requires sign-in.
3. Include the address or cross streets, a dated source link and what remains uncertain. For example, “The ramp is beside the east door. I could see the landing but couldn’t count the steps.” Leave the ownership box unchecked for a suggestion and submit the draft.

## Make a change

Follow [setup](../CONTRIBUTING.md#try-a-model-locally) and [check for overlapping work](../CONTRIBUTING.md#find-and-claim-a-place). Pick one row below. Use the examples as starting points for investigation. Run each command from the repository root. The focused checks cover the examples. Adapt them and add a test for your change. Use `npm run dev` and open `/city.html` at the printed URL for driving checks.

- For specific buildings or streets, [inspect every real frontage](../CONTRIBUTING.md#review-every-requested-frontage). Use overhead views for roofs, courtyards and lanes. Link dated viewpoints, label estimates and request missing photos. Use references only for observation. Compare matching game views. A building pull request must [show at least one photo of the real building](../CONTRIBUTING.md#show-the-real-building-in-the-pull-request).
- Include [all changes of level](../CONTRIBUTING.md#include-the-topography-of-every-site), stairs, landings, rails and ramps. Drive accessible approaches both ways. Leave `public/city/` untouched. Never rebuild the map for these tasks.
- Keep stable IDs, source dates, licences and attribution. Preserve offline play. For repeated objects, leave the area and return to check for duplicates and invisible obstacles.

## Buildings and businesses

| Start small | Check it in the game | Focused check |
|---|---|---|
| [Model one building](../CONTRIBUTING.md#a-building). Try the Bain Schubert lookup before choosing an available footprint. | Compare **Before** and **Street** in the preview, then **Drive there**. | `npm run new -- "Bain Schubert" --dry` |
| [Survey a block](../CONTRIBUTING.md#a-street-block). Document a corner return like [Rue Panet](panet/survey.md) and match it to its footprint. | Compare both sides at the junction and check the roofline from above. | `node --test test/panet-block.test.js` |
| [Verify a business](businesses.md). Match one address and tenant to its source ID. | Search the Compendium for both name and address. Check adjacent tenants remain distinct. | `node --test test/store-inventory.test.js` |
| [Detail a storefront](stores.md). Adjust a sign in [storestyles.js](../src/city/storestyles.js) on an existing wall such as Ti Mordons. Keep real names in sourced records and signs fictional. | Approach from both ends of the sidewalk. Check the sign clears windows and doors. | `node --test test/stores.test.js` |
| [Draw a repeating texture](../CONTRIBUTING.md#a-texture). Follow [red brick](../textures/red-brick/texture.json) with original pixels. | Preview it on a long wall. Look for seams and unwanted glow. | `npm run check red-brick` |

## Roads and public spaces

| Start small | Check it in the game | Focused check |
|---|---|---|
| [Connect a stair landing](stairs.md) to its approach as at Place des Arts. | Drive up and down the flight. Check tyres follow the smooth surface. | `node --test test/stairs.test.js` |
| [Check a bridge](carrieres.md). Trace one Saint-Denis approach in [carrieres.js](../src/city/carrieres.js). | Cross the deck and pass underneath. Check the car stays on the correct level. | `node --test test/carrieres.test.js` |
| [Correct a ground finish](road-surfaces.md). Compare one Olmsted path segment with its surface tag. | Check the material boundary at a bend and watch for a new bump. | `node --test test/road-surfaces.test.js` |
| [Survey a back lane](panet/court.md). Trace one driveway lip and gate in [panet-court.js](../src/city/panet-court.js). | Follow the gutter into the lane. Check closed gates stop the car and open sections stay clear. | `node --test test/panet-court.test.js` |
| [Detail a park](../src/city/park-amenities.js). Check one seating edge at Théâtre de Verdure. | Drive between seating and stage. Check both collision faces. | `node --test test/park-amenities.test.js` |
| [Check a tree](tree-profiles.md). Compare a surveyed trunk with its estimated crown. | Switch seasons and check curb clearance. | `node --test test/tree-profiles.test.js` |
| [Mark a sports court](sports.md). Check the line layout of one Parc La Fontaine pitch. | Look down from above, then check for flicker at ground level. | `node --test test/sports.test.js` |
| [Place street furniture](pilot-furniture.md). Review one withheld Saint-Denis record against the sidewalk. | Check clearance from entrances, trees and bike racks. | `node --test test/pilot-furniture.test.js` |
| [Orient a sign](pilot-signs.md). Check a stop panel against its approaching lane. | Read it from the driver’s side and inspect the reverse face. | `node --test test/pilot-signs.test.js` |

## Bikes and transport

| Start small | Check it in the game | Focused check |
|---|---|---|
| [Check a cycle lane](cycle-network.md). Trace a REV segment through one junction in [cycle-layout.js](../src/city/cycle-layout.js). | Follow the paint through the crossing. Check the driving lane stays open. | `node --test test/cycle-tracks.test.js` |
| [Verify a BIXI rack](bixi.md). Match a station ID to a curb and flag estimated orientation. | Compare the offline entry with the rack. Check collision at each end. | `node --test test/bixi.test.js` |
| [Detail a métro or REM entrance](../src/city/transit/README.md). Compare a doorway with the Rosemont example. | Open `/preview.html?building=station-rosemont` and inspect each entrance from the street. | `node --test test/transit.test.js` |
| [Improve a bus](../src/city/bus.js). Adjust one destination display. | Watch two buses turn. Check legibility and front clearance. | `node --test test/bus.test.js` |
| [Inspect a rail crossing](rail-tracks.md). Follow the grooves in [railway.js](../src/city/railway.js). | Cross the rails slowly. Check sleepers end before the pavement. | `node --test test/railway.test.js` |
| [Check aircraft](aircraft.md). Compare a simulated YUL turn with the heading in [live-aircraft.js](../src/city/live-aircraft.js). | Enable aircraft offline. Watch the nose through a turn and check the simulated label. | `node --test test/live-aircraft.test.js` |

## Driving and sound

| Start small | Check it in the game | Focused check |
|---|---|---|
| [Detail a vehicle](../src/city/fleet-models.js). Adjust a plough blade’s silhouette. | Rotate the Compendium vehicle preview and check the blade against its collision width in play. | `node --test test/fleet.test.js` |
| [Check moving traffic](../src/city/traffic.js). Trace one turn on René-Lévesque. | Follow both directions. Watch lane choice, stopping gaps and clipping. | `node --test test/traffic.test.js` |
| [Check parking](parking.md). Verify a bus stop exclusion on Sainte-Catherine Ouest. | Check boarding space and collisions, then confirm Cedar keeps residential parking. | `node --test test/parking.test.js` |
| [Tune handling](handling.md). Try one grip change in [Tuning](../src/params.js) with the existing default preserved. | Repeat the same snowy turn before and after, then reset. | `node --test test/physics.test.js` |
| [Balance horns](../src/city/horn-sound.js). Adjust the falloff of a passing vehicle. | Watch the vehicle pass and listen for direction, distance and clipping. | `node --test test/horns.test.js` |
| [Improve radio controls](../src/city/radio.js). Check focus after a local playlist change. | Use your own audio offline. Check pause, mute and keyboard return to driving. Keep playback opt-in. | `node --test test/radio.test.js` |

## Maps, menus and data

| Start small | Check it in the game | Focused check |
|---|---|---|
| [Check a live feed](live-traffic.md). Add a stale road report fixture in the [traffic tests](../test/live-traffic.test.js). | Simulate lost access. Check stale notices expire and estimated congestion remains labelled. | `node --test test/live-traffic.test.js` |
| [Improve GPS](../src/city/gps-view.js). Keep a selected point under a moving pinch. | Zoom and pan in portrait and landscape. Verify the destination marker stays put. | `node --test test/gps-view.test.js` |
| [Fix a HUD interaction](../src/city/drive-tools.js). Check focus when opening Tuning from the expanded map. | Try keyboard and touch. Close the panel and resume steering. | `node --test test/drive-tools.test.js` |
| [Improve the gallery](../src/city/gallery.js). Check one model’s preview link. | In `/gallery.html` search by address and select **Open in 3D**. Confirm the entrance. | `node --test test/catalog.test.js` |
| [Improve Compendium search](../src/city/registry-filters.js). Add an accented-name search case. | In `/compendium` try both spellings and reopen the shared link. | `node --test test/registry-ui.test.js` |
| [Correct a source](landmarks/compendium.md). Add dated evidence for one component in [components.json](landmarks/components.json). | Open its component link and check the source, confidence and prior credits. | `node --test test/compendium.test.js` |
| [Correct coverage](landmarks/registry.md). Trace a duplicate lead through aliases and preview slugs. | Compare the gallery and Compendium. Check one model appears once and nearby entrances remain distinct. | `node --test test/contribution-data.test.js` |

Before submitting, run the [full checks](../CONTRIBUTING.md#checks-and-a-pull-request). Include your evidence, what changed, what you tested and any gaps. Follow the [licence and attribution rules](../CONTRIBUTING.md#licence).
