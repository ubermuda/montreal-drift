// Station Rosemont · 420 Boulevard Rosemont
export default function model({ s, outline, height, C }) {
  const frame = 0x27233f, glass = 0x465979;

  s.prism(outline,0,height-0.32,frame,null);
  s.prism(outline,height-0.32,height,C.slate);
  bays(7,12,4.92,[4,5,6,7]);
  bays(3,15,4.92,[5,6]);
  bays(4,13,4.92);
  bays(6,10,4.92,[3,4]);
  bays(2,4,4.92);
  nameplate(14,2.87,2.19,1,0,0.35);

  // The two canopies fold up from dark Y-shaped supports.
  for (const [z,side] of [[-8.64,-1],[10.24,1]]) {
    for (const x of [1,5.7,9.2]) {
      s.box(x-0.16,x+0.16,0,5.4,z-0.16,z+0.16,C.dark,null);
      for (const d of [-1,1]) s.bar([x,4.22,z],[x,6.36,z+d*2.8],0.14,frame);
    }
    for (const d of [-1,1]) {
      const x0 = side<0 ? -6 : -1.9;
      const corner = (x,t,h) => [x,5.35+t*1.15+h,z+d*t*3.02];
      const a=corner(x0,0,0), b=corner(13.58,0,0), c=corner(13.58,1,0), e=corner(x0,1,0);
      s.face([a,b,c,e],[0,-1,0],C.slate);
      s.face([a,b,c,e].map(([x,y,z])=>[x,y+0.19,z]),[0,1,0],C.snow);
      s.bar(b,c,0.13,frame);
      s.bar(a,e,0.13,frame);
      s.bar(c,e,0.12,C.steel);
      s.bar(corner(x0,0,-0.07),corner(13.58,0,-0.07),0.065,C.warm,0.87);
    }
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
    const letters = { E: '40000646 0333', M: '0600234046', N: '06004640', O: '103041453616050110', R: '06003041423303 2346', S: '40100102133344453606', T: '0040 2026' };
    const name = "ROSEMONT";
    const unit = scale/6, half = name.length*3;
    s.pane(x,y-5*unit,z,nx,nz,(2*half+14)*unit,10*unit,frame,0.06);
    s.disc(x-nz*(half+3)*unit,y,z+nx*(half+3)*unit,nx,nz,2.5*unit,C.gold,0.9,10,0.18);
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
