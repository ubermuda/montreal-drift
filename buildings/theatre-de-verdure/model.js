// The audience looks across the water through an open stage.
export default function model({ s, outline, height, C }) {
  const steel = 0x322e44;
  s.prism(outline, 0, 1.1, C.slate, C.wood);
  s.box(-9.2, 9.25, 1.1, 1.28, -14.7, 14.7, steel, 0x866160);
  for (const side of [-1, 1]) {
    const z = side * 12;
    s.box(-8.9, 7.2, 1.28, 8.15, z-2.4, z+2.4, steel, null);
    for (let i = -7; i <= 7; i++) {
      s.box(7.2, 7.54, 1.3, 8.1, z+i*.3-.06, z+i*.3+.06, C.slate, null);
    }
    for (let i = -8; i <= 6; i++) {
      const edge = side * 14.43;
      s.box(i, i+.17, 1.28, 8.15, edge-.14, edge+.14, C.dark, null);
    }
    s.pane(-8.9, 1.3, z, -1, 0, 2, 3, C.pane);
    s.pane(-8.9, 4.55, z, -1, 0, 2, .18, C.warm, .75);
  }
  // Recessed lighting bridges and the underside of the broad floating roof.
  for (const x of [-6, 0, 6]) {
    s.box(x-.18, x+.18, 7.55, 8.1, -10, 10, C.pane, null);
    for (let z = -8; z <= 8; z += 2) {
      s.box(x-.2, x+.2, 7.18, 7.6, z-.24, z+.24, steel, null);
      s.disc(x+.2, 7.37, z, 1, 0, .14, C.warm, .85, 6, .01);
    }
  }
  s.face([[-9.5,8,-15],[10,8,-15],[10,8,15],[-9.5,8,15]], [0,-1,0], C.dark);
  s.box(-9.5, 10, 8, 9.18, -15, 15, steel, null);
  s.box(-9.65, 10.15, 9.18, height, -15.15, 15.15, C.tin);
}
