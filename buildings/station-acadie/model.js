// Station Acadie · 6900 Boulevard de l'Acadie
export default function model({ s, outline, height, C }) {
  const frame = 0x27233f, glass = 0x465979;

  // Clipped corners, copper-green panels, split limestone courses.
  const stone = 0xb6afbf;
  s.prism(outline,0,3.62,0x745568,null);
  bays(4,13,3.59,[8,9,10,11]);
  bays(3,4,3.59,[1,2]);
  bays(1,13,3.59,[2,3,4]);
  for (const edge of [0,2,5]) {
    const [x,z]=outline[edge], [u,v]=outline[(edge+1)%6];
    const w=Math.hypot(u-x,v-z);
    for (let i=0;i<5;i++) {
      const t=(i+0.5)/5;
      s.pane(x+t*(u-x),0.23,z+t*(v-z),(z-v)/w,(u-x)/w,w/5-0.08,3.32,0x4b7875,0.21);
    }
  }
  s.prism(outline,3.62,4.82,stone);

  for (const y of [3.72,4.33]) {
    s.pane(4.06,y,0,1,0,19.55,0.11,C.steel);
    s.pane(-3.88,y,0,-1,0,19.91,0.11,C.steel);
  }
  s.box(3.96,6.08,3.28,3.92,-9.8,-0.74,C.pale);
  s.pane(6.09,3.65,-5.27,1,0,8.99,0.1,C.slate);
  nameplate(4.29,2.85,-5.04,1,0,0.32);
  // Stepped parapets rise at the far corner of the entrance hall.
  function courses(x,u,z,v,base,top) {
    s.box(x,u,base,top,z+0.05,v-0.05,C.dark,null);
    for (let y=base;y<top-0.15;y+=1.31) {
      const h=Math.min(y+1.2,top);
      s.box(x-0.07,u+0.07,y,h,z,v,stone,h>=top-0.12?C.snow:C.pale);
    }
  }
  courses(-3.3,3.69,-0.56,9.69,4.83,7.34);
  courses(-2.58,2.54,3.32,9.17,7.35,height);
  courses(2.83,4.34,7.8,9.65,0,8.98);
  courses(-3.62,-2.48,0.49,2.64,4.84,8.32);
  for (const z of [-7.6,-2.4]) {
    s.lathe(-1.9,z,[[0.86,4.83],[0.86,5.68],[0.75,5.81],[0,5.81]],10,[C.slate,frame,C.snow]);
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
    const letters = { A: '06103046 1333', C: '4010051646', D: '00062645412000', E: '40000646 0333', I: '0040 2026 0646' };
    const name = "ACADIE";
    const unit = scale/6, half = name.length*3;
    s.pane(x,y-5*unit,z,nx,nz,(2*half+14)*unit,10*unit,frame,0.06);
    s.disc(x-nz*(half+3)*unit,y,z+nx*(half+3)*unit,nx,nz,2.5*unit,C.blue,0.9,10,0.18);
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
