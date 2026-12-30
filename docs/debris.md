# Loose objects and precipitation

Cones, snapped props, hydrant drops and snow chunks use the shared 9.81 m/s² acceleration. A piece keeps its world altitude when the surface below it changes. The launch layer selects the ground or deck. Past the mapped deck edge, debris can fall to the lower road. Collision against building footprints remains two-dimensional.

Cones and broken tops advance with the 120 Hz vehicle simulation. Chunks have a per-slot fixed-step remainder, so a newly emitted chunk never inherits an old slot's time. At contact the velocity splits into components perpendicular and parallel to the slope. Fast impacts rebound, and friction removes tangential speed. At rest a fallen pole samples three points along its length for support. The top rotates approximately like a uniform rod. Its centre of mass and detailed mesh contacts are estimates.

The normal restitution and friction pairs are 0.35 and 0.72 for cones, 0.18 and 0.85 for broken tops, and 0.32 and 0.55 for snow chunks. Cone motion also uses estimated horizontal quadratic drag of 0.028 per metre. These are game estimates for packed snow. Powder uses linear drag with a terminal speed of about 1.4 m/s. Chunks fade after landing and have an eight-second safety limit. Particle counts are capped and recycled.

Falling weather particles enter the view at estimated terminal speeds. Snow uses 0.5–1.5 m/s following [Ferguson and Breyfogle, Remote Identification of Precipitation Type](https://arc.lib.montana.edu/snow-science/objects/issw-1994-222-259.pdf#page=5). Rain uses 4–9 m/s for ordinary to large drops, based on [Chow, Maidment and Mays, Applied Hydrology, section 3.3](https://ponce.sdsu.edu/Applied_Hydrology_Chow_1988.pdf#page=41). The weather effect wraps around the camera and does not simulate accumulation.

Run `node --test test/debris.test.js test/city.test.js` for flight, launch-layer, contact, reset and frame-rate checks. For a downhill example drive north from `city.html?x=-952.325&z=-658.2125&heading=0&scale=1` towards the cone. The impact speed, grade and secondary collisions affect how far it slides.
