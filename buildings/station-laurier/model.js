// Station Laurier · 475 Avenue Laurier Est
export default function model({ s, outline, height, C }) {
  const frame = 0x27233f, glass = 0x465979;

  // Long masonry service wall and glazed corner vestibule.
  s.prism(outline,0,height,0x79545e,null);
  s.prism(outline,height,height+0.16,C.stone);
  bays(7,10,3.83,[3,4,5]);
  bays(6,7,3.83,[3,4]);
  bays(5,6,3.83);
  for (let i=0;i<13;i++) {
    s.pane(2.76,0.15,-14.15+1.18*i,1,0,1.12,3.32,i%2 ? C.stone : 0x907e95);
  }
  s.pane(2.76,3.56,-7,1,0,15.2,0.74,frame);
  // A strip of coloured poster panels just beneath the charcoal transom.
  const posters = [C.tin,0xb1807c,C.pale,C.copper,0x985e76,C.gold];
  for (let i=0;i<10;i++) {
    const z = 14.04-i*1.404;
    s.pane(4.99,2.81,z,1,0,1.28,0.89,posters[i%6],0.22);
    s.disc(5.05,3.25,z,1,0,0.3,posters[(i+2)%6],0.35,8);
  }
  s.box(-5.08,6.6,4.35,4.94,0.44,16.32,C.trim);
  s.pane(4.82,3.83,7.71,1,0,14,0.5,frame);
  s.face([[4.83,4.35,0.44],[6.6,4.35,0.44],[6.6,4.35,16.32],[4.83,4.35,16.32]],[0,-1,0],C.dark);
  s.face([[-5.08,4.35,14.76],[4.83,4.35,14.76],[4.83,4.35,16.32],[-5.08,4.35,16.32]],[0,-1,0],C.dark);
  for (let z=1.5;z<16;z+=2.32) {
    s.face([[5,4.34,z],[6.6,4.34,z],[6.6,4.34,z+0.18],[5,4.34,z+0.18]],[0,-1,0],C.warm,0.96);
  }
  nameplate(5.09,2.72,8.42,1,0,0.26);
  nameplate(0,2.73,14.96,0,1,0.26);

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
    const letters = { A: '06103046 1333', E: '40000646 0333', I: '0040 2026 0646', L: '000646', R: '06003041423303 2346', U: '000516364540' };
    const name = "LAURIER";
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
