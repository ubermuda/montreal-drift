// Measured in map metres. Only the door position, wall plane and height
// come from geometry. Widths and all display details are estimates.
// See docs/grocery-frontages.md for the branch audit and licences.
const names = { rouge:'Mets Trop', pantry:'Ici Gros Appétit', basket:'ProviGros', night:'Couche Tôt' };

function shop(id, file, x, z, turn, width, top, style, door, building, permit, distance, detail) {
  const name = names[style] ?? detail;
  const lintel = style === 'night' || style === 'corner' ? 4.02 : 5.22;
  const reason = (style !== 'corner' && detail) || 'Numbered shop entrance matches the mapped tenant address';
  const sources = [
    'https://www.openstreetmap.org/node/'+door,
    'https://www.openstreetmap.org/way/'+building,
    'https://donnees.montreal.ca/dataset/etablissements-alimentaires#'+permit,
    '© OpenStreetMap contributors (ODbL), Montréal extract 2026-12-26 · Ville de Montréal (CC BY 4.0), 2026-12-28',
  ];
  const evidence = reason+'. Estimated width, threshold, materials and lettering. See docs/grocery-frontages.md.';
  return { id, file, x, z, turn, width, top, style, name, lintel, distance, evidence, sources, customModel:true };
}

export const GROCERY_STOREFRONTS = [
  shop('store:osm:node:7437872873', 'outer/-22_-16.tile', -5355.983, 3879.426, 5.778942, 10, 8.59, 'rouge', 11973104024, 310454476, 132836, 0.001),
  shop('store:osm:node:7457684614', 'outer/-26_29.tile', -6496.161, -7245.167, 5.082508, 8, 6.91, 'rouge', 11973757937, 37117598, 125683, 0.004),
  shop('store:osm:way:1078368896', 'outer/-11_19.tile', -2584.063, -4895.036, 2.574927, 15, 11.09, 'rouge', 12223106472, 1078368896, 4568, 0.003, 'Single automatic public entrance on the named supermarket building'),
  shop('store:osm:node:867695552', 'outer/2_22.tile', 507.153, -5586.957, 4.300448, 4.3, 5.5, 'rouge', 11595906992, 46866277, 5431, 0.005, 'Only mapped main entrance of the retail building containing the supermarket'),
  shop('store:osm:node:7430331073', 'outer/-4_-11.tile', -934.961, 2611.689, 1.466772, 12, 7.0, 'pantry', 1365625721, 122146526, 129072, 0.073),
  shop('store:osm:node:5217244801', 'outer/-45_7.tile', -11228.032, -1837.483, 0.847716, 16, 7.7, 'pantry', 12501966198, 1351339370, 113383, 0.005),
  shop('store:osm:node:6960991760', 'outer/9_-15.tile', 2431.314, 3678.082, 3.482197, 14, 21.84, 'pantry', 13132032519, 96022559, 125985, 0.006),
  shop('store:osm:node:2151276112', 'outer/-22_-4.tile', -5299.012, 870.542, 1.01391, 4.36, 6.59, 'pantry', 10796875013, 205153504, 17668, 0.004),
  shop('store:osm:node:2778690136', 'outer/-31_24.tile', -7568.347, -6178.694, 1.172887, 10, 28.2, 'pantry', 9594373525, 1042237412, 116589, 0.002, 'One of two shop doors numbered 10760, on the same building by the mapped tenant'),
  shop('store:osm:node:1740597659', 'outer/-92_-19.tile', -22876.199, 4602.012, 5.353783, 7.8, 6.0, 'pantry', 12487232636, 1275846611, 128348, 0.001),
  shop('store:osm:node:656328619', 'outer/-88_-22.tile', -21939.629, 5231.106, 3.420035, 14, 8.3, 'basket', 8597092970, 926423420, 129148, 0.004, 'Only shop entrance of the commercial building containing the Kirkland supermarket'),
  shop('store:osm:node:5527782636', 'outer/-17_-12.tile', -4034.187, 2818.916, 5.728732, 4.7, 8.7, 'basket', 5529388371, 576310573, 123835, 0.024, 'Sole mapped entrance of the Monkland grocery building, tagged automatic and wheelchair accessible'),
  shop('store:osm:node:9354563722', 'outer/-15_20.tile', -3607.328, -5195.039, 3.435827, 1.48, 9.41, 'corner', 9354563721, 1013935881, 119547, 0.003, 'Dép Hop'),
  shop('store:osm:node:9354599846', 'outer/-14_20.tile', -3299.936, -5002.403, 5.20633, 1.45, 6.5, 'corner', 9354599845, 1013941863, 110383, 0.008, 'Dép Bise'),
  shop('store:osm:node:9359668784', 'outer/-14_22.tile', -3284.428, -5519.202, 4.869806, 1.82, 6.7, 'corner', 9359668783, 165384454, 15400, 0.0, 'Dép Mixte'),
  shop('store:osm:node:9359831173', 'outer/-13_21.tile', -3063.126, -5382.478, 4.912675, 1.91, 7.2, 'corner', 9359831170, 1014522204, 131366, 0.002, 'Dép Dinozo'),
  shop('store:osm:node:9233931677', 'outer/-21_-4.tile', -5065.773, 853.331, 1.004502, 5.8, 8.95, 'corner', 12503261827, 390426872, 4390, 0.004, 'Dép Murmure'),
  shop('store:osm:node:9362845918', 'outer/-14_21.tile', -3462.824, -5446.34, 5.727374, 5.4, 7.41, 'corner', 9362839814, 1014949946, 125904, 0.005, 'Dép Assez Plus'),
  shop('store:osm:node:9405435005', 'outer/-12_20.tile', -2920.451, -5010.76, 5.703657, 5.6, 7.41, 'corner', 9405434992, 949199778, 6079, 0.001, 'Dép À Toute Heure'),
  shop('store:osm:node:13305245599', 'outer/-26_33.tile', -6478.931, -8369.503, 2.611231, 6, 7.5, 'corner', 13305245600, 1248579792, 124599, 0.009, 'Dép de Lit'),
  shop('store:osm:node:4486798990', 'outer/-119_-44.tile', -29617.42, 10841.371, 1.240094, 6, 4.41, 'night', 8701956993, 939382776, 90041, 0.0),
  shop('store:osm:node:8566214933', 'outer/7_-20.tile', 1869.192, 4951.292, 0.766721, 5.6, 19.06, 'night', 8566214932, 922777456, 60256, 0.007),
  shop('store:osm:node:11390838415', 'outer/-26_23.tile', -6421.113, -5945.909, 2.75504, 6, 5.3, 'night', 11390838420, 1228345819, 6053, 0.003),
  shop('store:osm:node:11883583021', 'outer/-17_-2.tile', -4085.187, 450.139, 4.139305, 5.7, 5.8, 'night', 11883583019, 243710999, 11409, 0.003),
  shop('store:osm:node:10929126660', 'outer/-26_29.tile', -6371.273, -7378.243, 1.027151, 5.5, 4.09, 'night', 10929126658, 1176278888, 117193, 0.007),
  shop('store:osm:node:1940657193', 'outer/-84_-11.tile', -20954.482, 2679.01, 0.629209, 6.4, 4.7, 'night', 12500988324, 1351232091, 116535, 0.0),
];
