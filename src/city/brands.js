// What each store looks like: a name, a style, colours and what it sells. The stores are invented: no real
// names, no logos. A new one needs an invented name too.
//
// To rename a store, change `name` here.
// Where each one stands is in tools/map/areas/central.stores.json. To add a store: a look here, a place there, then make_stores.py.
//
//   name     the words on the sign; `short`: a shorter name for big letters
//   style    how its wall is dressed, one of STYLES in storestyles.js: toybox, crooked, giant, animals, balloons or lanterns. Any store can take any style.
//   sells    one of THINGS in storestyles.js
//   main     colour of the building, `other`: of what it sells, `letters`: of balloon letters. All are toned down for the night.
//   inside   colour of the light in the windows, `spill`: of the light on the snow in front
//   animal   who sits on the sign in the animals style: { fur, pale, ears: round, point, long or antlers, extra }
export const BRANDS = {
  atchoum: { name: 'Atchoum', style: 'lanterns', sells: 'cross', main: 0xc81a32, other: 0xff8a80, letters: 0xff8a80, inside: 0xfff0d8, spill: 0xff5a50, animal: { fur: 0xd8d4f0, extra: 'owl', ears: 'point' } },
  moudugenou: { name: 'Mou du genou', style: 'toybox', sells: 'bag', main: 0x8a3a62, other: 0xe0384e, letters: 0xff4a66, inside: 0xffdcae, spill: 0xffb070, animal: { fur: 0xc8643a, extra: 'tail', ears: 'point' } },
  cafefrette: { name: 'Café Frette', style: 'animals', sells: 'cup', main: 0xa83034, other: 0xd8383e, letters: 0xf04a44, inside: 0xffc46a, spill: 0xff8a48, animal: { fur: 0x8a5238, pale: 0xd8a878, extra: 'beaver' } },
  cinesieste: { name: 'Ciné Sieste', style: 'balloons', sells: 'popcorn', main: 0x5a3fae, other: 0xffc84a, letters: 0xffc84a, inside: 0xffb347, spill: 0xff6a3a, animal: { fur: 0x8a84a8, extra: 'raccoon' } },
  tricottard: { name: 'Tricot Tard', style: 'crooked', sells: 'sweater', main: 0x1c7a5a, other: 0x3aa070, letters: 0x58c886, inside: 0xfff0c8, spill: 0xb8f0a0, animal: { fur: 0x7a5448, pale: 0xb08a78, ears: 'antlers', extra: 'moose' } },
  grosbobo: { name: 'Gros Bobo', style: 'toybox', sells: 'pill', main: 0x2f62c8, other: 0xe0404e, letters: 0xffd84a, inside: 0xfff6e0, spill: 0xfff0b0, animal: { fur: 0xe8e4fa, pale: 0xffffff } },
  essouffles: { name: 'Les Essoufflés', style: 'animals', sells: 'ball', main: 0x2a58c0, other: 0x58b8f0, letters: 0x5ab4ff, inside: 0xd6ecff, spill: 0x70a8ff, animal: { fur: 0xb8a8c0, ears: 'long' } },
  piedsgauches: { name: 'Deux Pieds Gauches', style: 'giant', sells: 'shoe', main: 0x3a3058, other: 0xe0383e, letters: 0xf0444a, inside: 0xfff4ea, spill: 0xff6a60, animal: { fur: 0xb08a6a, ears: 'point', extra: 'lynx' } },
};
