export default function model({ s, outlines, C }) {
  for (const i of [0,3]) {
    s.prism(outlines[i],0,5.4,C.slate);
    s.windows(outlines[i],[[0.4,4]],{every:3,w:2.7,lit:0.7});
  }
  // Two separate theatre footprints cut into the low exhibition hall.
  for (const i of [1,2]) {
    const ring = outlines[i];
    const x = i===1 ? -2 : -24.5;
    const z = i===1 ? -19.3 : 2.6;
    const sign = i===1 ? 1 : -1;
    s.prism(ring,0,5.6,C.steel,null);
    const rim = ring.map(([a,b]) => [x+(a-x)*1.13+sign*1.6,18+sign*(a-x)*0.26,z+(b-z)*1.13]);
    ring.forEach(([a,b],k) => {
      const j = (k+1)%ring.length;
      const [u,v] = ring[j];
      const out = [a-x,0,b-z];
      const p = rim[k], q = rim[j];
      const inner = ([t,h,w]) => [x+(t-x)*0.89,h-0.4,z+(w-z)*0.89];
      s.face([[a,5.6,b],[u,5.6,v],q,p],out,k%3 ? C.tin : C.pale);
      s.face([p,q,inner(q),inner(p)],[0,1,0],C.snow);
      s.face([inner(p),inner(q),[x,13,z]],[0,1,0],C.dark);
    });
  }
}
