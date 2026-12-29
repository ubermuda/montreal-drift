export default function model({ s, outline, C }) {
  s.light(0,15,0.45);
  s.prism(outline,0,3,C.rubble);
  s.prism(outline,3,13,C.stone);
  s.windows(outline,[[0.6,1.5],[4.1,3.2],[8.5,3.4,'round']],{
    every:3.2,w:1.55,lit:0.55,skip:(x,z)=>x>16 && Math.abs(z)<9
  });
  s.light();
  s.prism(outline,12.8,13.5,C.trim);
  s.gable(-14.6,17.9,-12.4,12.4,13.5,18,'x',C.snow,C.pale);
  s.box(-10,10,16.7,19,-3,3,C.slate);
  for (const n of [-1,1]) for (let x=-9;x<=9;x+=2)
    s.pane(x,17.6,3*n,0,n,1.6,1.1,C.warm,0.7);
  s.gable(-10.3,10.3,-3.3,3.3,19,20.3,'x',C.snow,C.trim);
  // Portico and the broad stair to the main floor.
  for(let i=0;i<6;i++) s.box(20.9,21.5-i*0.1,i*0.5,i*0.5+0.5,-7,7,C.pale);
  s.box(19,22.7,2.6,3.1,-7.2,7.2,C.trim);
  s.pane(21.13,3,0,1,0,3.5,5,C.wood);
  for (const z of [-6,-3.6,-1.2,1.2,3.6,6]) {
    s.lathe(21.75,z,[[0.85,3],[0.85,3.6],[0.6,3.9],[0.49,12],[0.85,12.5]],8,C.trim);
  }
  s.box(16,22.8,12.4,13.9,-7.7,7.7,C.pale);
  s.gable(16,23,-8,8,13.9,17.6,'x',C.snow,C.trim);
  s.disc(23,15.2,0,1,0,0.86,C.stone);
}
