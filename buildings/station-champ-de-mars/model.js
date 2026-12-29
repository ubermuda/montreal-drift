// Station Champ-de-Mars · 940 Rue Sanguinet
export default function model({ s, outline, height, C }) {
  const frame = 0x27233f, glass = 0x465979;

  // The glass hall rises towards the garden. Low service rooms flank its foot.
  const low = height-1.8;
  const rise = z => low+0.292*(z+6.8);
  s.prism(outline,0,low,frame,null);
  s.box(1.72,13.3,low,low+0.28,-16.09,-6.81,C.stone);
  s.box(-7.5,1.72,low,low+0.16,-8.7,-6.58,C.steel);
  bays(9,7,low,[2,3,4]);
  bays(8,6,low);
  bays(1,5,low);
  bays(6,14,low,[9,10,11,12]);
  bays(4,13,low);
  bays(5,18,low);
  nameplate(15.49,2.85,-1.97,1,0,0.31);
  nameplate(7.35,2.82,-16.27,0,-1,0.28);

  // Stained glass: sweeping white arcs and warm, translucent-looking colour fields.
  for (const side of [-1,1]) {
    const x = side*15.33;
    for (let i=0;i<14;i++) {
      const a=-6.78+i*1.63, b=a+1.63;
      s.face([[x,low,a],[x,low,b],[x,rise(b),b],[x,rise(a),a]],
        [side,0,0], [0x475477,0x496984,0x506879,0x765766][i%4],0.29);
    }
    // Coloured ribbons are partitioned at the mullions by the dark framing.
    function ribbon(z,y,w,h,from,to,thickness,c,depth) {
      const point = (angle,t) => {
        const u = Math.cos(angle)*t, v = Math.sin(angle)*t;
        return [x+side*depth, y+h*v+0.78*u, z+w*u-0.9*v];
      };
      for (let j=0; j<18; j++) {
        const a=from+(to-from)*j/18, b=from+(to-from)*(j+1)/18;
        s.face([point(a,1),point(b,1),point(b,1-thickness),point(a,1-thickness)],
          [side,0,0],c,0.65);
      }
    }
    ribbon(8.3,4.51,5.6,3.54,1.47,5.65,0.21,C.bulb,0.265);
    ribbon(9.1,4.83,4.17,2.82,-0.18,3.96,0.49,0x242343,0.3);
    ribbon(9.21,4.06,3.21,1.89,0.34,4.97,0.89,0xd04537,0.34);
    ribbon(8.16,4.46,1.92,1.48,0.58,3.87,0.79,0xff912c,0.37);
    ribbon(12.4,6.58,2.44,2.09,0.17,2.35,0.65,0x93a545,0.38);
    for (let i=0;i<14;i++) {
      const z = -6.58+i*1.62;
      s.pane(x+side*0.31,0.1,z,side,0,0.08,rise(z)-0.11,frame);
    }
  }
  for (let i=0;i<18;i++) {
    const x=-14.48+1.703*i;
    s.pane(x,low-0.01,16.14,0,1,1.62,rise(16)-low,[glass,0x705565,0x536c80][i%3],0.23);
  }
  for (let x=-15.1;x<16;x+=5.05) s.box(x-0.13,x+0.13,0,rise(16),15.95,16.42,C.stone,null);

  const slab = (x,z,h) => [x,rise(z)+h,z];
  const roof = h => [slab(-17,-8,h),slab(17,-8,h),slab(17,17.6,h),slab(-17,17.6,h)];
  s.face(roof(0),[0,-1,0],C.dark);
  s.face(roof(0.46),[0,1,0],C.snow);
  for (let i=0;i<4;i++) {
    const j=(i+1)%4;
    s.face([roof(0)[i],roof(0)[j],roof(0.46)[j],roof(0.46)[i]],
      [[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]][i],C.trim);
  }
  for (const x of [-16,16]) s.bar(slab(x,-7,-0.18),slab(x,17.5,-0.18),0.21,C.pale);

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
    const letters = { A: '06103046 1333', C: '4010051646', D: '00062645412000', E: '40000646 0333', H: '0006 0343 4046', M: '0600234046', P: '06003041423303', R: '06003041423303 2346', S: '40100102133344453606', '-': '0333' };
    const name = "CHAMP-DE-MARS";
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
