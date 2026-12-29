export default function model({ s, outline, C }) {
  s.prism(outline,0,1.1,C.rubble);
  s.prism(outline,1.1,9.5,0xaa8992);
  s.windows(outline,[[4,4,'round']],{every:4,w:2.3,skip:x=>x>15});
  s.box(14,23.25,9.4,12.3,-8.4,8.4,C.pale);
  s.box(13.8,23.55,12,12.5,-8.6,8.6,C.trim);
  s.box(-19,13,9.4,11,-4,4,C.steel);
  s.gable(-19,13,-4,4,11,13,'x',C.snow,C.pale);
  for (const n of [-1,1]) {
    for (let x=-17;x<=11;x+=3) s.pane(x,9.7,4*n,0,n,2.55,1,C.warm,0.75);
    for (const z of [4.1,6.3]) for (const y of [1.5,6.2])
      s.pane(23.06,y,z*n,1,0,1.55,2.7,C.warm,0.8);
    for (const z of [2.8,7.65]) s.box(22.8,23.4,0,11.9,n*z-0.28,n*z+0.28,C.trim);
  }
  s.pane(23.06,0,0,1,0,4.9,6,C.trim,0,'round');
  s.pane(23.18,0,0,1,0,4,5.6,C.wood,0,'round');
  s.disc(23.26,3.7,0,1,0,1.45,C.warm,0.8);
  s.box(23.25,23.5,0,3.4,-2,2,C.wood);
  for(const z of [-0.94,0.94]) s.pane(23.5,0.9,z,1,0,1.38,2,C.gold,0.9);
  for(let z=-1.6;z<=1.6;z+=1.6) s.pane(23.06,6.4,z,1,0,1.22,2.3,C.cool,0.7);
  s.box(22.9,23.6,9.5,11.3,-3,3,C.trim);
}
