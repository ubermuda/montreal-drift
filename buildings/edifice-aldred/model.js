export default function model({ s, outline, rect, C }) {
  s.light(0,22,0.55);
  s.prism(outline,0,9,C.rubble);
  s.windows(outline,[[0.5,6.7]],{every:4.1,w:2.9,lit:0.8,skip:(x,z)=>x>13 && Math.abs(z)<6});
  s.light();
  for (const z of [-4,0,4]) {
    s.pane(13.42,0,z,1,0,3.6,7.8,C.trim);
    s.pane(13.53,0,z,1,0,3.2,7.4,C.wood);
    for (const offset of [-0.72,0.72])
      s.pane(13.64,0.6,z+offset,1,0,1.25,2.7,C.gold,0.82);
    for (let j=-2;j<=2;j++) s.pane(13.64,4,z+j*0.58,1,0,0.38,2.9,C.warm,0.85);
  }
  s.box(13.2,15.3,3.5,3.92,-6.1,6.1,C.bronze);
  // The continuous limestone piers narrow with the stepped crown.
  function tier(ring,base,top,floors) {
    s.prism(ring,base,top-0.9,C.stone,null);
    const pitch = (top-base-1)/floors;
    ring.forEach(([x,z],i) => {
      const [a,b] = ring[(i+1)%ring.length];
      const length = Math.hypot(a-x,b-z);
      const count = Math.floor(length/4);
      const nx = (z-b)/length, nz = (a-x)/length;
      for(let k=0;k<count;k++) {
        const t = (k+0.5)/count;
        const u = x+(a-x)*t, v = z+(b-z)*t;
        const w = length/count;
        s.pane(u,base,v,nx,nz,w-1.05,top-base-1,C.dark);
        for(let j=0;j<floors;j++) {
          const lit = (k*7+j*11+i*3)%13<5;
          s.pane(u+nx*0.1,base+0.55+j*pitch,v+nz*0.1,nx,nz,w-1.45,pitch*0.68,
            lit ? C.warm : C.pane,lit ? 0.76 : 0);
        }
        const px = x+(a-x)*k/count, pz = z+(b-z)*k/count;
        s.bar([px,base,pz],[px,top+0.6,pz],0.34,C.pale);
      }
    });
    s.prism(ring,top-0.9,top+0.15,C.trim);
  }
  tier(outline,9,39,6);
  tier(rect(-11,12,-20,21).reverse(),39.1,61,5);
  tier(rect(-10,11,-14,15).reverse(),61.1,75,3);
  tier(rect(-8,9,-10,11).reverse(),75.1,85,2);
  s.box(-6,7,85,89,-8,9,C.pale);
  s.box(-4,5,89,91.5,-6,7,C.trim);
}
