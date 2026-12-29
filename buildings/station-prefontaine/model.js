// Station Préfontaine · 3100 Rue Hochelaga
export default function model({ s, outline, height, C }) {
  const frame = 0x27233f, glass = 0x465979;

  const ochre = 0xe2a635;
  s.prism(outline,0,height,frame,null);
  s.prism(outline,height,height+0.12,C.steel);

  // The map already records each fold in the curtain wall. Set the glass
  // between the yellow flanges, with a bevel at the head and sill.
  for (let i=0;i<outline.length;i++) {
    if ((i>30 && i<44) || i===76) continue;
    const [x,z]=outline[i], [u,v]=outline[(i+1)%outline.length];
    const w=Math.hypot(u-x,v-z), nx=(z-v)/w, nz=(u-x)/w;
    const p=(t,y)=>[x+(u-x)*t+0.08*nx,y,z+(v-z)*t+0.08*nz];
    const normal=[nx,0,nz];
    const a=Math.abs(x)>Math.abs(u) ? 0 : 1, b=1-a;
    s.face([p(a,0.89),p(a,2.36),p(b,3.08),p(b,0.13)],normal,i%2?0x304962:glass,0.26);
    s.face([p(a,2.36),p(b,3.08),p(b,3.2),p(a,3.2)],normal,ochre,0.35);
    s.face([p(a,0.89),p(b,0.13),p(b,0),p(a,0)],normal,ochre,0.32);
    if (a===0) s.bar(p(0,0),p(0,3.28),0.1,ochre,0.4);
  }

  // Low glass lantern running over the concourse, with red cross beams.
  s.box(-4.2,4.2,3.32,3.57,-12.84,25.6,C.steel,glass);
  for (let z=-12.8;z<25.5;z+=2.43) {
    s.box(-4.28,4.28,3.58,3.78,z,z+0.24,0xa04f47);
    s.face([[-3.96,3.61,z+0.36],[3.96,3.61,z+0.36],[3.96,3.61,z+0.54],[-3.96,3.61,z+0.54]],[0,1,0],C.warm,0.7);
  }
  bays(35,6,3.12,[2,3]);
  bays(39,6,3.12);
  bays(37,9,3.12,[5,6]);
  bays(76,10,3.12,[4,5]);
  s.box(-5.52,5.68,2.68,3.79,-26.89,-24.67,C.stone);
  s.box(-5.3,-1.66,0,3.54,-26.4,-25.61,0xbb503a);
  s.disc(-3.5,1.75,-26.4,0,-1,1.37,C.trim,0.15,18);
  s.disc(-3.5,1.75,-26.41,0,-1,0.76,C.blue,0.65,16,0.23);
  s.disc(-3.5,1.75,-26.41,0,-1,0.61,C.white,0.95,16,0.29);
  s.disc(-3.5,1.75,-26.41,0,-1,0.5,frame,0.6,16,0.35);
  s.pane(-3.5,1.67,-26.7,0,-1,0.87,0.16,C.bulb,0.9);
  for (const d of [-1,1]) s.bar([-3.51,1.75+d*0.35,-26.84],[-3.11,1.75,-26.84],0.068,C.white,0.9);
  nameplate(1.86,3.17,-26.92,0,-1,0.33);
  nameplate(4.92,2.82,-20.73,1,0,0.27);

  // Curtain wall along a measured edge. Door indices follow the outline.
  function bays(edge, count, top, doors = []) {
    const [x,z] = outline[edge], [u,v] = outline[(edge+1)%outline.length];
    const dx = (u-x)/count, dz = (v-z)/count, w = Math.hypot(dx,dz);
    const nx = -dz/w, nz = dx/w;
    for (let i=0; i<count; i++) {
      const a = x+dx*(i+0.5), b = z+dz*(i+0.5);
      const lit = (i+edge)%5 < 2;
      function pane(y,h,colour,glow=0,depth=0,width=w-0.1) {
        s.pane(a+depth*nx,y,b+depth*nz,nx,nz,width,h,colour,glow);
      }
      if (top>2.8) {
        pane(2.7,top-2.76,i%3 ? glass : 0x596b91,0.23);
        pane(2.78,0.08,C.warm,0.7,0.06,w-0.22);
      }
      if (doors.includes(i)) {
        pane(0.04,2.56,C.trim,0.06);
        pane(0.34,1.93,frame,0.1,0.065,w-0.36);
        pane(1.04,0.15,C.gold,0.85,0.13,w-0.38);
      } else {
        pane(0.17,2.43,lit ? 0x995e55 : 0x394160,0.3);
        pane(1.05,0.08,C.tin,0.12,0.07);
        if (lit) pane(1.93,0.16,C.warm,0.59,0.06,w-0.24);
      }
    }
  }

  // Draw the route dot and station name on a dark lintel.
  function nameplate(x,y,z,nx,nz,scale) {
    const letters = { A: '06103046 1333', E: '40000646 0333', F: '400006 0333', I: '0040 2026 0646', N: '06004640', O: '103041453616050110', P: '06003041423303', R: '06003041423303 2346', T: '0040 2026' };
    const name = "PREFONTAINE";
    const unit = scale/6, half = name.length*3;
    s.pane(x,y-5*unit,z,nx,nz,(2*half+14)*unit,10*unit,frame,0.06);
    s.disc(x-nz*(half+3)*unit,y,z+nx*(half+3)*unit,nx,nz,2.5*unit,C.copper,0.9,10,0.18);
    const point = (p,q) => [x+nx*0.19+nz*p*unit,y+q*unit,z+nz*0.19-nx*p*unit];
    [...name].forEach((letter,i) => {
      for (const path of letters[letter].split(' ')) {
        for (let j=0; j<path.length-2; j+=2) {
          const p = 6*i-half+3+Number(path[j]), q = 3-Number(path[j+1]);
          const u = Number(path[j+2])-Number(path[j]), v = Number(path[j+1])-Number(path[j+3]);
          const k = 0.53/Math.hypot(u,v), a = k*v, b = -k*u;
          s.face([point(p+a,q+b),point(p+u+a,q+v+b),point(p+u-a,q+v-b),point(p-a,q-b)], [nx,0,nz], C.bulb,0.94);
        }
      }
    });
  }
}
