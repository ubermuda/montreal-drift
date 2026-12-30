// Permanent IDs match the existing map. Renaming a sign never changes a link.
function shop(id, name, category, number, x, z, turn, spill) {
  const street = id === 'cafefrette' ? 'Peel' : 'Sainte-Catherine Ouest';
  return { id, name, category, address: `${number} rue ${street}`, x, z, turn, spill };
}

// Primary wall centres in metres. The registry can read these without loading Three or a city tile.
export const STOREFRONTS = [
  shop('atchoum', 'PharmaPire', 'Pharmacie', 1120, -155.99, 191.85, 2.5388, 0xadcfff),
  shop('moudugenou', 'Racines Carrées', 'Vêtements', 1025, -124.46, 111.72, 5.6858, 0xffd999),
  shop('cafefrette', 'Ti Mordons', 'Café', 1257, -94.4, 145.37, 4.1064, 0xff9861),
  shop('cinesieste', 'Ciné Banqueroute', 'Cinéma', 977, -73.83, 40.04, 5.6931, 0xff6043),
  shop('tricottard', 'Simonac', 'Grand magasin', 977, -58.96, 18.42, 5.6716, 0x85ffbd),
  shop('grosbobo', 'Jean Tousse', 'Pharmacie', 980, -60.78, 53.48, 2.538, 0xffabba),
  shop('essouffles', 'Sports Expirés', 'Sport', 930, -10.65, -19.78, 2.5473, 0x75cbff),
  shop('piedsgauches', 'Pied Barré', 'Chaussures', 900, 0.16, -35.65, 2.538, 0xffc090),
];

export const BRANDS = Object.fromEntries(STOREFRONTS.map((shop) => [shop.id, shop]));
