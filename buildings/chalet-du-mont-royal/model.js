export default function model({ s, outline, C }) {
  s.light(0,10,0.48);
  s.prism(outline,0,1,C.rubble,null);
  s.prism(outline,1,8,C.pale);
  s.windows(outline,[[1.6,4.5,'round']],{every:4.6,w:2.5,skip:(x,z,nx)=>nx>0.9});
  s.light();
  // The terrace wall changes bearing slightly at its centre.
  for (let k=-5;k<=5;k++) {
    const z = 5*k;
    const slope = z>0 ? 0.022 : 0;
    const x = 15.63+slope*(z-0.56);
    s.pane(x,0.6,z,1,-slope,4.3,6.55,C.rubble,0,'round');
    s.pane(x+0.09,0.8,z,1,-slope,3.7,5.96,C.warm,0.78,'round');
    s.bar([x+0.28,0.8,z],[x+0.28,6.7,z],0.09,C.wood);
    s.bar([x+0.28,4.8,z-1.8],[x+0.28,4.8,z+1.8],0.1,C.wood);
  }
  s.box(-11,17,7.8,8.5,-29,29,C.wood);
  s.gable(-11,17,-29,29,8.5,15,'z',C.snow,C.pale,10);
  s.gable(-17,1,-13,13,8,13,'x',C.snow,C.stone,5);
  for (const z of [-16,16]) {
    s.box(-3,0,10,16,z-1,z+1,C.rubble);
    s.box(-3.3,0.3,15.7,16.4,z-1.3,z+1.3,C.trim);
  }
}
