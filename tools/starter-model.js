// NAME
// Directions, in metres: +x is the front, towards the street; +z is to the right as the building looks out (your left as you
// face it); y is up. All the drawing tools are in docs/drawing.md.
export default function model({ s, outline, height, front, left, right, C }) {
  s.light(0, 8, 0.35); // a warm glow from the street, fading out at 8 m
  s.prism(outline, 0, height, C.stone); // walls and a snowy flat roof
  s.windows(outline, [[1, 1.6, 'flat'], [4, 1.6, 'flat']], { every: 3.5, w: 1.2, lit: 0.4 }); // rows: [height from the ground, height of the window, shape]
  s.light();
  s.pane(front, 0.1, (left + right) / 2, 1, 0, 1.2, 2.3, C.wood); // the door
}
