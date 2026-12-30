// Reviewed entrances only. Source keys are stable across sign changes. The tile
// owns the measured wall and can differ from the tile containing the doorway.
// Display types, lettering, widths and architectural details are interpretations.
// Exclude OSM nodes 12065389165 and 13092918034 (level=1) and 8749658363
// (airport duty-free). A wall match alone cannot establish a street entrance.
import { GROCERY_STOREFRONTS } from './grocery-frontages.js';
import frontages from './store-frontages.json' with { type: 'json' };

const signs = [
  ['store:osm:way:623920315', 'outer/-5_23.tile', 'tools', 'Réno Panique'],
  ['store:osm:way:86981961', 'outer/-3_18.tile', 'market', 'MaxiMiam'],
  ['store:osm:way:623918811', 'outer/-6_23.tile', 'market', 'MaxiMiam'],
  ['store:osm:way:812668181', 'outer/18_41.tile', 'fuel', 'Ultra Mare'],
  ['store:osm:node:3013603653', 'outer/-7_-23.tile', 'bank', 'Banque Matinale'],
  ['store:osm:way:857909835', 'outer/-43_-1.tile', 'tools', 'Pneu Canadien'],
  ['store:osm:way:544416187', 'outer/-8_-22.tile', 'pharmacy', 'Jean Tousse'],
  ['store:osm:node:12181016102', 'outer/2_-18.tile', 'sushi', 'Sushi Chop'],
  ['store:osm:node:5585549213', 'outer/-1_-24.tile', 'pharmacy', 'PharmaPire'],
  ['store:osm:node:11973008735', 'outer/2_-18.tile', 'corner', 'Sept Nuits'],
  ['store:osm:way:361155463', 'outer/-50_-27.tile', 'corner', 'Provi Tard'],
  ['store:osm:node:1764213416', 'outer/-8_-21.tile', 'cycle', 'VélEddy'],
  ['store:osm:node:2328318135', 'outer/-4_-17.tile', 'pub', 'Côte Sans Mousse'],
  ['store:osm:node:3746837929', '2_5.tile', 'sushi', 'Sushi Sa Va'],
  ['store:osm:node:3013603656', 'outer/-8_-22.tile', 'market', 'Fruit Sha La La'],
  ['store:osm:way:370734091', '3_5.tile', 'art', 'Des Tubes'],
  ['store:osm:node:13112961383', 'outer/-8_-20.tile', 'diner', 'Chez Pong'],
  ['store:osm:node:4224507295', 'outer/-8_-21.tile', 'fashion', 'NouLoupiot'],
  ['store:osm:node:13112961385', 'outer/-8_-20.tile', 'diner', 'Boum Je Mange'],
  ['store:osm:node:5556965034', 'outer/-6_-18.tile', 'cafe', 'Yo Coco'],
  ['store:osm:node:7191942591', 'outer/-3_-17.tile', 'cafe', 'Café Déséquilibre'],
  ['store:osm:node:10827810290', 'outer/-2_-12.tile', 'home', 'Triompouf'],
  ['store:osm:node:11229806278', 'outer/-8_-20.tile', 'market', 'Dollarien'],
  ['store:osm:node:11972598953', 'outer/-8_-21.tile', 'sushi', 'Umami Piqué'],
  ['store:osm:node:11972598958', 'outer/-8_-21.tile', 'diner', 'Wok Oui'],
  ['store:osm:node:11972599047', 'outer/-8_-21.tile', 'fashion', 'Prêt Surplus Prêt'],
  ['store:osm:node:11972684532', 'outer/-6_-17.tile', 'salon', 'Ongles Luna'],
  ['store:osm:node:11972765788', 'outer/-8_-21.tile', 'market', 'Jambon Moine'],
  ['store:osm:node:11972796881', 'outer/-8_-21.tile', 'barber', 'Barbe Latino'],
  ['store:osm:node:11972820061', 'outer/-8_-22.tile', 'optics', 'Les Biclous'],
  ['store:osm:node:11972881458', 'outer/-7_-23.tile', 'barber', 'À Ras'],
  ['store:osm:node:11972881636', 'outer/-8_-21.tile', 'pub', 'Shoot Toujours'],
  ['store:osm:node:11972945836', 'outer/-8_-21.tile', 'home', 'Va Literie'],
  ['store:osm:node:11972946585', 'outer/-8_-22.tile', 'sushi', 'Zen Sushi'],
  ['store:osm:node:11972964808', 'outer/-8_-21.tile', 'art', 'Galerie On Y Va'],
  ['store:osm:node:11973022857', 'outer/-6_-24.tile', 'diner', 'Pâtes Quelle'],
  ['store:osm:node:11973029270', 'outer/-8_-23.tile', 'jewel', 'Joyau Bravo'],
  ['store:osm:node:11973049231', 'outer/-8_-21.tile', 'barber', 'Mara Tif'],
  ['store:osm:node:12065389168', 'outer/-8_-22.tile', 'pub', 'Mousse Monkey'],
  ['store:osm:node:12065397269', 'outer/-8_-22.tile', 'ink', 'Moine Encré'],
  ['store:osm:node:12181016101', 'outer/2_-18.tile', 'diner', 'Oeuf En Retard'],
  ['store:osm:node:12368027290', 'outer/-6_-17.tile', 'art', 'Beau Land'],
  ['store:osm:way:158547992', 'outer/9_22.tile', 'fashion', 'Village des Velours'],
  ['store:osm:node:13090669864', 'outer/-7_-23.tile', 'market', 'Variété Moine'],
  ['store:osm:node:13090669866', 'outer/-7_-23.tile', 'salon', 'Hi Tif'],
  ['store:osm:node:13092918044', 'outer/-8_-22.tile', 'salon', 'Palirouge'],
  ['store:osm:node:13126074786', 'outer/-8_-21.tile', 'diner', 'Kili Miam'],
  ['store:osm:node:13126074793', 'outer/-8_-21.tile', 'barber', 'Ciel Mes Tifs'],
  ['store:osm:way:47330578', 'outer/-43_-7.tile', 'parcel', 'Fait Exprès'],
  ['store:osm:way:129584971', '2_5.tile', 'cinema', 'Ciné Perplexe'],
  ['store:osm:way:165384453', 'outer/-14_22.tile', 'diner', 'Déli Pluche'],
  ['store:osm:way:314358086', 'outer/-20_0.tile', 'corner', 'Super Relâche'],
  ['store:osm:way:371060889', '2_5.tile', 'cinema', 'Cinémathé Glacé'],
  ['store:osm:way:1018942095', 'outer/-13_19.tile', 'tyre', 'Pneu Très Bien'],
  ['store:osm:way:1346029357', 'outer/-31_0.tile', 'pet', 'Avenue du Wouf'],
];

export const PROCEDURAL_STOREFRONTS = signs.flatMap(([id, file, style, name]) => {
  const source = frontages[id];
  if (source?.faces.length !== 1) return [];
  return [{ id, file, style, name, ...source.faces[0] }];
}).concat(GROCERY_STOREFRONTS);

export const PROCEDURAL_STOREFRONT_IDS = PROCEDURAL_STOREFRONTS.map(shop => shop.id);
