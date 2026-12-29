export default function model({ s, outline, C }) {
  s.light(0,19,0.57);
  s.prism(outline,0,2,C.rubble);
  s.prism(outline,2,17,C.pale);
  s.windows(outline,[[2.8,5,'round'],[10,4.6]],{every:4,w:2.3,lit:0.7,skip:x=>x>8});
  // Align the colonnade to the individual steps in the bank frontage.
  for (const z of [-12.6,-9,-5.4,-1.8,1.8,5.4,9,12.6]) {
    s.lathe(12.14,z,[[1.28,2.7],[1.28,3.5],[0.94,4],[0.76,14.4],[1.25,15],[1.25,15.6]],10,C.trim);
  }
  for(const z of [-10.8,-7.2,-3.6,0,3.6,7.2,10.8]) {
    const x = z<-4 ? 11.21 : z<-1 ? 10.95 : z<5 ? 9.87 : 10.6;
    s.pane(x,2.9,z,1,0,2.45,7.4,C.wood,0,'round');
    s.pane(x+0.15,4,z,1,0,1.91,5.8,C.warm,0.83,'round');
  }
  s.light();
  s.box(8,13.55,2.55,3,-14.6,14.6,C.stone);
  s.box(8,13.65,15.5,17.9,-15,15,C.trim);
  s.gable(5.6,13.6,-15.4,15.4,17.9,23.6,'x',C.snow,C.pale);
  for(let i=-4;i<=4;i++) s.pane(13.6,18.15,i*2.3,1,0,1.7,3.95-0.72*Math.abs(i),C.trim,0,'round');
  s.lathe(-3.2,0,[[10,17],[10,21],[10.6,21.5],[10,22],[9,25],[6,28],[2,29.5],[1.4,31],[0,31.3]],
    20,[C.stone,C.trim,C.snow,C.copper,C.copper,C.snow,C.gold,C.snow]);
}
