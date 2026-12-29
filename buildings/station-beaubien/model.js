// Station Beaubien · 6530 Avenue De Chateaubriand
export default function model({ s, outline, height, C }) {
  const frame = 0x27233f, glass = 0x465979;

  // The narrow arm is the covered walk to the bus stops.
  const brick = 0x78465b;
  s.prism(outline,0,3.06,frame,null);
  s.prism(outline,3.06,3.62,C.trim);
  bays(3,23,2.99,[15,16,19,20]);
  bays(4,3,2.98); bays(8,2,2.98); bays(6,5,2.97,[1,2,3]);
  bays(9,40,2.95,[30,31,32,33]);
  bays(1,14,2.98);
  nameplate(25.16,2.76,-0.53,1,0,0.24);
  nameplate(18.4,2.72,-7.43,0,-1,0.25);
  for (let x=-31;x<31;x+=4.8) {
    s.box(x,x+0.38,0,3.07,-7.53,-7.17,C.stone,null);
    s.pane(x+1,2.47,-7.49,0,-1,0.62,0.21,C.warm,1);
  }
  // Brick apartments above the concourse, with paired balcony stacks.
  s.box(-8.57,24.97,3.63,height,-4.34,7.35,brick,C.snow);
  for (const [z,n] of [[7.35,1],[-4.34,-1]]) {
    for (let i=0;i<11;i++) {
      const x=-7.2+i*3.04;
      for (let j=0;j<4;j++) {
        const y=3.78+j*3.04;
        const lit = (i*3+j*7+(n+1)*2)%11<4;
        s.pane(x,y+0.49,z,0,n,1.9,1.8,lit?C.warm:frame,lit?0.68:0);
        s.pane(x,y+0.48,z+n*0.08,0,n,0.1,1.82,C.dark);
        if ([1,2,5,8,9].includes(i)) {
          const edge=z+n*1.23;
          s.box(x-1.49,x+1.49,y,y+0.16,Math.min(z,edge),Math.max(z,edge),C.slate);
          s.pane(x,y+0.17,edge,0,n,2.97,0.77,C.dark);
          s.pane(x,y+0.94,edge,0,n,2.97,0.09,C.trim);
        }
      }
    }
  }
  for (let j=0;j<4;j++) for (const z of [-2.3,1.7,5.6]) {
    s.pane(24.97,4.27+j*3.04,z,1,0,1.4,1.78,(j+z)>5?C.warm:frame,0.48);
  }
  s.box(-8.72,25.1,height,height+0.27,-4.5,7.46,C.slate);
  s.box(2.2,9.8,height+0.28,height+1.98,-1.5,4,C.rubble);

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
    const letters = { A: '06103046 1333', B: '00063645443303 30414233 0030', E: '40000646 0333', I: '0040 2026 0646', N: '06004640', U: '000516364540' };
    const name = "BEAUBIEN";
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
