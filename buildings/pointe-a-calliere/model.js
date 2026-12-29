export default function model({ s, outline, C }) {
  // Long triangular point of the Éperon, with a glazed ground floor.
  s.prism(outline,0,4.8,C.dark);
  s.windows(outline,[[0.4,4]],{every:3,w:2.65,lit:0.73});
  s.prism(outline,4.8,13,C.pale);
  s.windows(outline,[[6.1,4.7]],{every:3.8,w:1.28,lit:0.57});
  s.prism(outline,13,13.6,C.steel);
  const upper = [[-17,16],[7,-16],[17,-14],[17,24]];
  s.prism(upper,13.6,17.3,C.dark);
  s.windows(upper,[[13.8,3.2]],{every:2.9,w:2.6,hex:C.cool,lit:0.72});
  s.prism(upper,17.3,17.9,C.trim);
  // Observation deck with an open metal crown above it.
  s.box(3,14,17.9,24,1,12,C.stone);
  s.box(2.6,14.4,24,28,0.6,12.4,C.slate);
  for(const n of [-1,1]) for(let k=-2;k<=2;k++) {
    s.pane(8.5+n*5.9,24.3,6.5+k*2.25,n,0,2.05,3.3,C.cool,0.56);
    s.pane(8.5+k*2.25,24.3,6.5+n*5.9,0,n,2.05,3.3,C.warm,0.64);
    s.bar([8.5+n*5.9,28,6.5+k*2.8],[8.5+n*5.9,31,6.5+k*2.8],0.1,C.dark);
    if (n>0) s.bar([2.6,31,6.5+k*2.8],[14.4,31,6.5+k*2.8],0.13,C.steel);
  }
  for(const z of [3,5.4,7.8,10.2]) s.pane(14,18.3,z,1,0,0.67,5,C.pane);
  s.box(20.7,24,4.2,4.85,-9,11,C.tin);
}
