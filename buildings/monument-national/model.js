export default function model({ s, outline, C }) {
  s.prism(outline,0,21.6,C.stone);
  s.windows(outline,[[1,3],[7,3],[13,3],[17,3]],{every:5,w:2,skip:(x,z,nx)=>nx>0.9});
  // Shopfronts and three diminishing tiers of multi-light windows.
  for (let i=-5;i<=5;i++) {
    const z = i*4.6;
    for (const [y,h,w] of [[0,4.9,4],[5.9,6.3,3.7],[13,4.4,3.3],[18,2.8,2.9]]) {
      const shape = y===0 ? 'flat' : 'round';
      s.pane(18.17,y,z,1,0,w,h,C.trim,0,shape);
      s.pane(18.28,y+0.14,z,1,0,w-0.5,h-0.38,C.wood,0,shape);
      for (const n of [-1,1])
        s.pane(18.39,y+0.38,z+n*(w-0.55)/4,1,0,(w-1)/2,h-1.2,i%3 || y<7 ? C.warm : C.pane,i%3 || y<7 ? 0.8 : 0);
    }
  }
  for (const y of [5,12.4,17.45,21.25]) s.box(17.9,18.85,y,y+0.48,-25.7,25.6,C.trim);
  s.box(18,21.4,4.4,5.1,-7,7,C.rust);
  for(let z=-6.6;z<=6.6;z+=0.6) s.pane(21.4,4.55,z,1,0,0.26,0.28,C.bulb,1);
  s.box(-16,5,21.6,32.6,-14,14,C.rust);
  s.box(-16.3,5.3,32.2,32.9,-14.3,14.3,C.steel);
}
