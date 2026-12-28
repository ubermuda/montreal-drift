// Maison Saint-Gabriel (1698): a tall fieldstone farmhouse between two low wings, with a steep roof, small dormers and a pair of
// chimneys on each gable. +x is the front, towards Place Dublin.
export default function model({ s, outline, left, right, C }) {
  const [front, back] = [5.6, -5.6]; const [a, b] = [-10.5, 10.5]; const eaves = 6.4; const ridge = 12.6;
  const slope = (x) => ridge - (Math.abs(x) * (ridge - eaves)) / 6.1; // height of the main roof above x
  const lit = (x, y, z, n, w, h) => { s.pane(x, y - 0.12, z, n, 0, w + 0.3, h + 0.25, C.trim); s.picture(x + n * 0.05, y, z, n, 0, w, h, 'paned-window'); };

  // The low wings follow the measured outline, so that what you see is what you hit.
  s.light(0, 6, 0.3); s.paper(outline, 0, 3, 'fieldstone', { top: null });
  const x0 = Math.min(...outline.map((p) => p[0])); const x1 = Math.max(...outline.map((p) => p[0]));
  s.light();
  s.gable(x0 - 0.3, x1 + 0.3, left - 0.3, a, 3, 6.2, 'z', C.snow, C.wood, 1.6);
  s.gable(x0 - 0.3, x1 + 0.3, b, right + 0.3, 3, 6.2, 'z', C.snow, C.wood, 1.6);

  // The house itself, a storey taller.
  s.light(0, 9, 0.3); s.paper([[back, a], [front, a], [front, b], [back, b]], 0, eaves, 'fieldstone', { top: null });
  for (const [z, n] of [[a - 0.28, -1], [b + 0.28, 1]]) s.sheet([[back, eaves, z], [front, eaves, z], [0, ridge - 0.3, z]], [0, 0, n], 'fieldstone');
  s.light(); s.gable(back - 0.5, front + 0.5, a - 0.25, b + 0.25, eaves, ridge, 'z', C.snow, C.wood);

  // Windows and the door.
  for (const n of [1, -1]) {
    const wall = n > 0 ? Math.max(front, x1) : Math.min(back, x0);
    for (const z of [-7.6, -3.8, 3.8, 7.6]) lit(wall, 1, z, n, 1.1, 1.5);
    for (const z of [-15.6, 15.6]) lit(wall, 0.9, z, n, 1, 1.4);
    for (const z of [-7.6, -3.8, 0, 3.8, 7.6]) lit(n > 0 ? front : back, 4.2, z, n, 1, 1.4);
    for (const z of [-5.6, 0, 5.6]) { // dormers
      const x = n * 3.9; const y = slope(3.9) - 0.1; s.box(Math.min(x, n * 1.6), Math.max(x, n * 1.6), y, y + 1.5, z - 0.65, z + 0.65, C.white);
      s.gable(Math.min(x + n * 0.2, n * 0.6), Math.max(x + n * 0.2, n * 0.6), z - 0.85, z + 0.85, y + 1.5, y + 2.3, 'x', C.snow, C.white);
      s.picture(x, y + 0.3, z, n, 0, 0.75, 1, 'paned-window');
    }
  }
  const door = Math.max(front, x1); s.pane(door, 0, 0, 1, 0, 1.7, 2.7, C.trim); s.pane(door + 0.1, 0, 0, 1, 0, 1.2, 2.3, 0x9c3f58, 0.15); s.disc(door + 0.1, 3.1, 0.9, 1, 0, 0.16, C.gold, 1, 6);

  // Two chimneys on each gable, and the little belfry.
  for (const z of [a + 0.6, b - 0.6]) for (const x of [-1.7, 1.7]) { s.box(x - 0.55, x + 0.55, slope(1.7) - 1, ridge + 1, z - 0.55, z + 0.55, C.stone); s.box(x - 0.68, x + 0.68, ridge + 1, ridge + 1.3, z - 0.68, z + 0.68, C.trim); }
  s.lathe(0, 0, [[0.6, ridge - 0.5], [0.5, ridge + 1.2], [0.75, ridge + 1.3], [0, ridge + 2.7]], 6, [C.white, C.white, C.snow]);
}
