# Emergency vehicles

Police SUVs, ambulances and pumpers share the normal traffic routes, signals and collision rules. One moving unit at a time can take a 10–16 second call. Adjacent drivers slow in their lanes and approaching drivers can wait at the stop line. Cars already crossing or directly ahead keep moving to clear the route. A stopped player still blocks the responding vehicle.

## Emergency settings

- **Emergency vehicles** (`emergencyRate`) changes how frequently new units appear. At zero the call ends and existing units drive normally. Press R for a fresh sample.
- **Call frequency** (`responseRate`) changes the wait between calls. At zero, active calls end and other drivers no longer yield. Emergency vehicles can still appear in ordinary traffic.
- **Siren volume** (`sirenVolume`) controls only sound. Zero mutes it. Audio starts after a key or pointer gesture and fades out by 145 m, on pause or on loss of focus.
- **Flashing lights** (`emergencyFlashes`) switches between a slow alternating pulse and steady lights at zero.

Vehicle sizes, response timing and distances are gameplay estimates. Geometry, lettering and the three synthesised siren sweeps are original. Run `node --test test/emergency*.test.js` to check the fleet. The street views below show game traffic with the response flag enabled for the camera.

## Street views

The blue patrol livery draws on the [SPVM vehicle colours](https://spvm.qc.ca/en/Fiches/Details/SPVMs-175th-anniversary).

![Blue patrol SUV with white door panels and a red and blue light bar](emergency-police.png)

The yellow box body and blue stripe follow the [Urgences-santé fleet reference](https://www.urgences-sante.qc.ca/wp-content/uploads/2025/10/RAG-2024-2025-Urgences-Sante.pdf#page=4).

![Yellow ambulance with blue medical star and roof lights](emergency-ambulance.png)

The pumper carries a roof ladder, side lockers and hose fittings inspired by [Montréal fire service vehicles](https://sim.montreal.ca/nouveaux-vehicules-dintervention).

![Red pumper with a white roof, ladder and side equipment](emergency-fire.png)
