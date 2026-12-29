// Station Viau · 4855 Avenue Pierre-De Coubertin
export default function model({ s, outline, height, C }) {
  const frame = 0x27233f, glass = 0x465979;

  // Recessed lobby and fluted concrete piers below a projecting waffle slab.
  const concrete = 0xa096ab;
  s.prism(outline,0,4.47,frame,null);
  bays(3,36,4.42,[3,4,5,6,16,17,18,19,29,30,31,32]);
  bays(1,33,4.41,[5,6,7,27,28]);
  bays(0,11,4.41,[4,5,6]);
  bays(2,11,4.41,[4,5,6]);
  for (const n of [-1,1]) {
    for (const z of [-25.35,-14.92,-7.46,7.46,14.92,25.35]) {
      const x=8.39*n;
      s.box(x-0.31,x+0.31,0,4.48,z-1.38,z+1.38,concrete,null);
      for (let i=-5;i<=5;i++) s.pane(x+0.3*n,0,z+i*0.24,n,0,0.084,4.46,C.rubble);
    }
  }
  for (const z of [19.4,0,-19.4]) nameplate(8.57,2.91,z,1,0,0.36);
  // Repeating deep cross beams leave square pockets around the soffit.
  for (let i=0;i<=24;i++) {
    const z=-28.56+2.38*i;
    s.box(-10.73,10.73,4.5,5.76,z-0.13,z+0.13,concrete,null);
    if (i%3===1) s.pane(10.42,5.41,z+1.19,1,0,0.82,0.12,C.warm,0.9);
  }
  for (const x of [-10.34,-8.44,8.44,10.34]) {
    s.box(x-0.11,x+0.11,4.48,5.75,-29.26,29.26,C.stone,null);
  }
  for (const z of [-28.68,28.68]) {
    for (let x=-6;x<=6;x+=2) s.box(x-0.12,x+0.12,4.47,5.74,z-1.15,z+1.15,concrete,null);
  }
  s.face([[-11,5.74,-29.85],[-11,5.74,29.85],[11,5.74,29.85],[11,5.74,-29.85]],[0,-1,0],C.rubble);
  s.box(-11,11,5.74,6.18,-29.85,29.85,C.pale,null);
  s.box(-10.97,10.97,6.18,height,-29.82,29.82,C.slate);
  s.box(-11.01,11.01,height,height+0.11,-29.87,29.87,C.tin);
  for (const y of [6.43,6.85]) {
    s.pane(10.97,y,0,1,0,59.6,0.075,frame);
    s.pane(-10.97,y,0,-1,0,59.6,0.075,frame);
  }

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
    const letters = { A: '06103046 1333', I: '0040 2026 0646', U: '000516364540', V: '002640' };
    const name = "VIAU";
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
