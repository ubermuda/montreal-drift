export default function model({ s, outline, round, C }) {
  s.light(0,23,0.5);
  s.paper(outline,0,21,'fieldstone',{tint:C.stone});
  s.light();
  s.pane(6.92,0,0,1,0,2.4,4.1,C.trim,0,'round');
  s.pane(7.02,0,0,1,0,1.9,3.75,C.wood,0,'round');
  s.disc(7.1,2.8,0,1,0,0.42,C.warm,1);
  for (const y of [4.8,11.8,18.8]) s.lathe(0,0,[[7,y],[7.2,y+0.3],[6.8,y+0.45]],20,C.stone);
  outline.forEach(([x,z],i) => {
    const [u,v] = outline[(i+1)%outline.length];
    if (i%2===0) s.pane((x+u)/2,6+i*0.59,(z+v)/2,x,z,0.62,2.2,C.warm,0.64,'round');
  });
  s.lathe(0,0,[[6.9,20.5],[7.55,21.5],[7.55,22],[6.95,22.3]],20,[C.stone,C.trim,C.snow]);
  s.prism(round(0,0,7,16),21.9,26.2,C.stone);
  for (const [x,z] of round(0,0,6.9,16,0)) {
    s.pane(x,22.6,z,x,z,1.36,2.7,C.warm,0.8,'round');
    s.prism(round(x*0.94,z*0.94,0.83,5),26.1,27.6,C.rubble);
  }
  s.lathe(0,0,[[7,25.7],[7.4,26.1],[6.8,26.4]],16,[C.trim,C.snow]);
}
