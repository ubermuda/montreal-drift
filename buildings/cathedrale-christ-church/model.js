export default function model({ s, outline, C }) {
  s.prism(outline,0,10.5,C.stone);
  s.windows(outline,[[2.2,6.7,'gothic']],{every:4,w:2.1,lit:0.67,skip:x=>x>28});
  s.box(-25,29.31,10.5,15.7,-7.3,7.3,C.stone);
  s.gable(-25.5,29.6,-7.7,7.7,15.7,24,'x',C.snow,C.pale);
  s.gable(-16,-4,-16.7,16.7,10.5,20,'z',C.snow,C.stone);
  for (const n of [-1,1]) {
    s.gable(-4,29.4,n*6.8,n*11.7,10.5,13,'x',C.snow,C.stone);
    for(let x=-1;x<28;x+=4) s.pane(x,13.2,n*7.3,0,n,1.6,2.3,C.warm,0.8,'gothic');
    for (const z of [7.2,10.6]) {
      const h = z<8 ? 21 : 14;
      s.box(28.5,29.7,0,h,n*z-0.52,n*z+0.52,C.trim);
      s.lathe(29.1,n*z,[[0.96,h],[0,h+4]],4,C.slate);
    }
    s.pane(29.31,1,n*4.9,1,0,2.7,7.8,C.warm,0.8,'gothic');
  }
  s.pane(29.31,0,0,1,0,6.1,8,C.trim,0,'gothic');
  s.pane(29.45,0,0,1,0,5.2,7,C.wood,0,'gothic');
  for(let k=-2;k<=2;k++) s.pane(29.31,10.54,k*2,1,0,1.7,9-Math.abs(k)*1.65,C.cool,0.86,'gothic');
  // Square crossing tower, corner pinnacles and the aluminium needle.
  s.box(-15.3,-4.7,15,30,-5.3,5.3,C.pale);
  for(const n of [-1,1]) for(const k of [-2.2,0,2.2]) {
    s.pane(-10+n*5.3,23,k,n,0,1.6,5,C.dark,0,'gothic');
    s.pane(-10+k,23,n*5.3,0,n,1.6,5,C.dark,0,'gothic');
    if(k) s.lathe(-10+k*2,n*4.4,[[0.9,29],[0.9,31],[0,36]],4,C.trim);
  }
  s.lathe(-10,0,[[5.7,30],[0.15,68]],8,C.steel);
  s.bar([-10,67,0],[-10,70,0],0.13,C.gold);
  s.bar([-10,69,-1],[-10,69,1],0.13,C.gold);
}
