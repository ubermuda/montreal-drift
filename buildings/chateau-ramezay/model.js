export default function model({ s, outline, C }) {
  s.paper(outline,0,6.1,'fieldstone');
  s.windows(outline,[[1.35,2.7]],{every:3.5,w:1.35,lit:0.75,skip:x=>x>9});
  for (let z=-16;z<=12;z+=3.5) {
    if(z===-2) continue;
    s.pane(9.81,1.4,z,1,0,1.7,2.7,C.trim);
    s.picture(9.91,1.55,z,1,0,1.4,2.4,'paned-window');
    for (const d of [-1,1]) s.pane(9.82,1.4,z+d,1,0,0.42,2.7,C.rust);
  }
  s.pane(9.81,0,-2,1,0,2.7,4.6,C.trim,0,'round');
  s.pane(9.94,0,-2,1,0,2.15,4.3,C.wood,0,'round');
  s.disc(10.04,3.2,-2,1,0,0.7,C.warm,0.9);
  s.gable(-6.5,10.3,-18.6,18.4,6.1,12.1,'z',C.snow,C.stone);
  s.gable(-12.3,3,6.9,18.3,6.1,10.7,'x',C.snow,C.stone,3);
  for(const z of [-15,-10.5,-6,-1.5,3,7.5,12]) {
    s.box(5,8.8,7,9,z-1,z+1,C.stone);
    s.gable(4,9.1,z-1.2,z+1.2,9,10.4,'x',C.snow,C.trim);
    s.pane(8.8,7.55,z,1,0,1.2,1.3,C.warm,0.9);
  }
  for (const z of [-17.3,-5,6,17]) {
    s.box(-0.4,4,10.2,13.9,z-0.55,z+0.55,C.stone);
    s.box(-0.65,4.25,13.75,14.2,z-0.74,z+0.74,C.trim);
  }
  s.lathe(9.75,14.9,[[2.1,5.8],[2.1,8.2],[2.55,8.4],[0.16,14],[0,14.7]],12,
    [C.stone,C.trim,C.slate,C.gold]);
  s.pane(11.79,6.4,14.9,1,0,0.65,1.45,C.warm,0.8);
}
