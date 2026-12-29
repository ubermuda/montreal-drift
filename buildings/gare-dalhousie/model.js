export default function model({ s, outline, C }) {
  s.paper(outline,0,4.9,'fieldstone',{tint:C.pale});
  s.prism(outline,4.9,10.5,C.stone);
  s.windows(outline,[[0.5,3.6,'round'],[5.6,3.7]],{every:4,w:2,skip:(x,z,nx)=>nx>0.9});
  // A long glazed waiting room above the old track level.
  for(let i=-6;i<=6;i++) {
    const z = 4.1*i;
    s.pane(9.59,0,z,1,0,3.3,4.4,C.trim,0,'round');
    s.pane(9.72,0,z,1,0,2.9,4.15,C.wood,0,'round');
    s.pane(9.85,1,z,1,0,2.4,2.8,C.warm,0.68,'round');
    for(const d of [-1,0,1]) s.pane(9.59,5.45,z+d*1.18,1,0,1.05,4.35,
      i%4 ? C.warm : C.cool,0.77);
    s.bar([9.72,3.75,z+1.75],[12.16,4.96,z+1.75],0.1,C.dark);
  }
  s.box(9.4,12.5,4.95,5.3,-27.8,27.5,C.steel);
  s.box(-10,10,10.3,10.88,-28.2,28,C.trim);
  s.gable(-10,10,-28.2,28,10.88,15.1,'z',C.snow,C.pale,8);
  for(const z of [-16,16]) s.box(-1,1,14,16.4,z-0.7,z+0.7,C.bronze);
}
