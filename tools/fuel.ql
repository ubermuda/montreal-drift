[out:json][timeout:180][bbox:45.36,-74.02,45.74,-73.45];
nwr[amenity=fuel]->.fuel;
(
  .fuel;
  way(around.fuel:60)[building];
  way(around.fuel:60)[highway];
  nwr(around.fuel:60)[man_made];
  nwr(around.fuel:60)[amenity=fuel_pump];
  nwr(around.fuel:60)[advertising];
  nwr(around.fuel:60)[support];
  nwr(around.fuel:60)[fuel];
  nwr(around.fuel:60)[highway=street_lamp];
);
out geom;
