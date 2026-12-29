export default function model({ s, outline, height, C, chance }) {
  s.prism(outline,0,5.6,C.dark);
  s.windows(outline,[[0.4,4.9]],{every:3.7,w:3.35,lit:0.74});
  s.prism(outline,5.6,height,0x49657f);
  // Alternating strips of channel glass follow each bend of the envelope.
  outline.forEach(([x,z],i) => {
    const [a,b] = outline[(i+1)%outline.length];
    const length = Math.hypot(a-x,b-z);
    const nx = (z-b)/length, nz = (a-x)/length;
    const bays = Math.floor(length/3);
    for(let k=0;k<bays;k++) {
      const t = (k+0.5)/bays;
      const u = x+(a-x)*t, v = z+(b-z)*t;
      const width = length/bays;
      const glass = k%3 ? 0x78a2b5 : 0x60839f;
      s.pane(u,5.7,v,nx,nz,width-0.18,25.9,glass,0.18);
      for(let j=0;j<4;j++) {
        const lit = chance(u,j,v);
        if (lit<0.34) continue;
        s.pane(u+nx*0.1,7+6*j,v+nz*0.1,nx,nz,width-0.45,3.6,
          lit>0.91 ? C.warm : C.cool,lit>0.91 ? 0.65 : 0.31);
      }
    }
  });
  s.box(23,29,5.1,5.85,12,49,C.steel);
  for(let z=14;z<49;z+=4) s.box(26.25,26.85,0,5.1,z-0.2,z+0.2,C.trim);
  for(let z=-55;z<44;z+=28) s.box(-9,7,height,height+2.2,z-8,z+8,C.steel);
}
