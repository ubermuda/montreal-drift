export default function model({ s, outline, C, round }) {
  s.light(0,17,0.46);
  s.prism(outline,0,4,C.rubble);
  s.prism(outline,4,17,C.stone);
  s.windows(outline,[[0.8,2],[5,4.3,'round'],[11,3.8]],{every:4.2,w:1.85,lit:0.64});
  s.light();
  s.prism(outline,17,17.8,C.trim);
  s.prism(outline,17.8,21.6,C.pale);
  s.windows(outline,[[18.4,2.35]],{every:4.2,w:1.85,lit:0.55});
  for (const z of [-37.4,37.4]) {
    s.gable(-17,17.5,z-7.8,z+7.8,21.6,25,'x',C.snow,C.trim,5);
  }
  for (const n of [-1,1]) {
    for (let i=-2.5;i<=2.5;i++) {
      s.lathe(18.85*n,i*3.78,[[0.94,4],[0.7,4.9],[0.62,15.5],[1.1,16.3]],8,C.trim);
    }
    const x = n*18.6;
    s.box(x-1.6,x+1.6,16.2,17.55,-11.5,11.5,C.trim);
    s.box(x-1.5,x+1.5,3.2,4.3,-11.5,11.5,C.pale);
  }
  // Lit drum and ribbed copper cap over the central projection.
  s.prism(round(0,0,9.6,16),21.6,28,C.pale);
  for (const [x,z] of round(0,0,9.45,16,0))
    s.pane(x,22.2,z,x,z,1.8,4.8,C.warm,0.85,'round');
  s.lathe(0,0,[[9.6,27.8],[10.5,28.3],[10,28.9],[9,31.5],[6,34],[2,35.5],[0,36.2]],16,
    [C.trim,C.snow,C.copper,C.copper,C.snow,C.gold]);
}
