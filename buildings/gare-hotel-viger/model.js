export default function model({ s, outline, C }) {
  // The former hotel faces the square. A much lower railway wing runs behind it.
  s.prism(outline,0,12,C.bronze);
  s.windows(outline,[[1,3.6,'round'],[6.1,3.1]],{every:4.4,w:2,lit:0.62});
  s.gable(-59,25,-36.7,-18.5,12,17,'x',C.snow,C.rust,6);
  const hall = [[32,-34],[59.46,-34],[59.46,44.7],[32,44.2]];
  s.prism(hall,12,21,C.rust);
  s.windows(hall,[[12.8,2.9],[17.1,2.9]],{every:4,w:1.65,lit:0.65});
  s.box(31,60,20.9,21.7,-34.5,45.2,C.trim);
  s.gable(31,60,-34.5,45.2,21.7,30,'z',C.snow,C.rust,9);
  for (const z of [-28,5,38]) {
    s.box(47,60,21.7,25,z-5,z+5,C.bronze);
    s.gable(46.8,60.3,z-5.3,z+5.3,25,33,'x',C.slate,C.bronze);
    for(const d of [-2,0,2]) s.pane(60.3,25.4,z+d,1,0,1.35,3.1,C.warm,0.8,'round');
    for(const d of [-5,5]) {
      const t = z+d;
      s.lathe(58.6,t,[[2.1,17],[2.1,24],[2.55,24.6],[0.22,34],[0,35]],10,
        [C.bronze,C.trim,C.slate,C.gold]);
      s.pane(60.62,20.5,t,1,0,1,2.6,C.gold,1,'round');
    }
  }
  for(const z of [-19,-15,-11,-7,-3,14,18,22,26,30]) {
    s.box(54,58,22,24,z-1.2,z+1.2,C.rust);
    s.gable(53.8,58.3,z-1.45,z+1.45,24,25.8,'x',C.snow,C.pale);
    s.pane(58,22.3,z,1,0,1.4,1.6,C.warm,0.85);
  }
  s.box(59.3,62.5,4.8,5.3,-2,12,C.copper);
  for (const z of [0,2.5,5,7.5,10]) s.pane(59.63,0,z,1,0,2.25,4.6,C.wood);
  s.box(24,54,12,17,-44,-33,C.rust);
  s.gable(23.8,54.4,-44.4,-32.7,17,23,'x',C.snow,C.rust,5);
}
