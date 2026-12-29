export default function model({ s, outline, C }) {
  s.prism(outline,0,6,C.slate);
  s.windows(outline,[[0.55,4.75]],{every:4.1,w:3.6,lit:0.64});
  s.prism(outline,6,25,0x485273);
  s.windows(outline,[[9,4],[16,3.5]],{every:6,w:5.4,lit:0.33,hex:C.cool,skip:x=>x>140});
  // Coloured curtain wall facing Place Jean-Paul-Riopelle.
  const glass = [0xd44f74,0xe9704a,0xf1b652,0x74be97,0x50a4c4,0x7873c5,0xc35da1];
  for(let j=0;j<5;j++) for(let i=0;i<28;i++) {
    const z = -63.9+3.84*i;
    const y = 6+3.72*j;
    const x = 148.78+j*0.48;
    const c = glass[(i+Math.floor(i/4)+j*3)%glass.length];
    s.face([[x,y,z],[x,y,z+3.69],[x+0.46,y+3.55,z+3.69],[x+0.46,y+3.55,z]],
      [1,0,0],c,0.73);
  }
  s.box(147.6,151.6,24.6,25.3,-64,44,C.steel);
  s.box(147.8,151.8,5.4,6.05,-41,29,C.trim);
  for (let z=-39;z<30;z+=6) s.box(148.1,148.74,0,5.4,z-0.28,z+0.28,C.tin);
  s.box(-122,105,25,33,-52,42,C.steel);
  for(let i=-110;i<100;i+=22) {
    s.box(i,i+12,33,36.7,-36,26,C.slate);
    for (let z=-33;z<26;z+=6) s.pane(i+12,33.4,z,1,0,4.9,2.45,C.cool,0.52);
  }
}
