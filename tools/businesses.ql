[out:json][timeout:180][bbox:45.36,-74.02,45.74,-73.45];
(
  nwr[shop][name];
  nwr[office][name];
  nwr[craft][name];
  nwr[industrial][name];
  nwr[man_made=works][name];
  nwr[building~"^(office|industrial|commercial|warehouse|factory|retail)$"][name];
  nwr[landuse~"^(industrial|commercial|retail)$"][name];
  nwr[amenity~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|pharmacy|cinema|bank|fuel|car_rental|car_wash|bureau_de_change|money_transfer|internet_cafe|nightclub|clinic|dentist|veterinary|driving_school|theatre|casino|language_school|studio|music_school|spa)$"][name];
  nwr[tourism~"^(hotel|motel|hostel)$"][name];
  nwr[leisure~"^(fitness_centre|bowling_alley|amusement_arcade|escape_game|dance|trampoline_park)$"][name];
);
out body center;
node(w)[entrance];out body;
