// Place Gérald-Godin. A thin dark coping over two glazed bays.
export default function model({ s, outlines, height, C }) {
  const [hall, wing, entrance] = outlines;
  const frame = 0x242139, silver = 0xb4b3c5;
  const eaves = height + 0.65;
  const perimeter = [hall[0], hall[1], hall[2], ...wing.slice(6), ...wing.slice(0,3), ...entrance.slice(3,9)];
  for (const ring of outlines) s.prism(ring, 0, eaves, frame, null);
  s.prism(perimeter, eaves, eaves+0.2, C.stone, null);
  s.prism(perimeter, eaves+0.2, eaves+0.39, frame, C.snow);

  // Snow settles over the low planted hill above the left half of the hall.
  s.lathe(5, 3.8, [[3.9,eaves+0.38],[2.7,eaves+0.88],[1.2,eaves+1.26],[0,eaves+1.34]],
    10, [0xb9b7d9, C.snow, C.snow], { wide: 0.83 });

  // Reflected skyline across the continuous glass. Narrow vertical mullions,
  // amber ceiling lights and a darker band at the level of the plaza.
  function glazing(ring, edge, count, entry = false) {
    const [x,z] = ring[edge], [endX,endZ] = ring[(edge+1)%ring.length];
    const dx = (endX-x)/count, dz = (endZ-z)/count, w = Math.hypot(dx,dz);
    const nx = -dz/w, nz = dx/w;
    for (let i=0; i<count; i++) {
      const a = x+dx*(i+0.5), b = z+dz*(i+0.5);
      const door = entry && i>=8 && i<14;
      const warm = (i+edge)%7 < 3;
      function panel(y, h, colour, glow=0, depth=0, width=w-0.065) {
        s.pane(a+nx*depth,y,b+nz*depth,nx,nz,width,h,colour,glow);
      }
      const horizon = 3.1 + 0.18*Math.floor(i/3)%0.7;
      panel(horizon,eaves-horizon-0.04,i%4 ? 0x67799b : 0x8294ab,0.28);
      panel(2.68,horizon-2.68,warm ? 0x9b7570 : 0x505272,0.26);
      panel(2.72,0.065,C.warm,0.74,0.045,w-0.21);
      if (!door) {
        panel(0.14,2.51,warm ? 0x765358 : 0x37435f,0.19);
        panel(0.16,0.58,0x485275,0.2,0.05);
        panel(1.21,0.055,C.tin,0.23,0.06);
        if (warm) panel(1.92,0.15,C.gold,0.53,0.055,w-0.15);
      } else {
        // Satin metal swing doors with tall inset panes and safety markings.
        panel(0.03,2.58,silver,0.03,0.06,w-0.025);
        panel(0.44,1.74,0x463852,0.15,0.12,w-0.27);
        panel(1.05,0.16,C.gold,0.72,0.18,w-0.32);
        panel(2.26,0.31,frame,0,0.13,w);
      }
    }
  }
  glazing(entrance,5,16,true);
  glazing(entrance,3,9);
  glazing(wing,1,8);
  glazing(hall,1,11);
  glazing(hall,0,14);
  glazing(hall,2,7);
  glazing(hall,6,7);
  // Finned service panel on the long side.
  for (let i=0; i<18; i++) s.pane(1+i*0.18,0.1,-9.67,0,-1,0.15,4.92,C.steel);

  const front = entrance[5][0];
  s.box(front-0.18,front+0.23,0,eaves,0.13,0.52,C.pale,C.stone);
  s.pane(front+0.24,1.84,0.325,1,0,0.26,0.22,C.white,0.45);
  s.pane(front+0.13,2.3,5.36,1,0,0.99,0.2,0xcc3d37,0.7);

  // Small illuminated name strips above the two door banks.
  const letters = {
    M:'0600234046', O:'103041453616050110', N:'06004640', T:'0040 2026',
    '-':'0333', R:'06003041423303 2346', Y:'002340 2326', A:'06103046 1333', L:'000646'
  };
  for (const centre of [-1.65,-5.56]) {
    s.pane(front+0.24,2.31,centre+1.55,1,0,0.23,0.22,C.blue,0.88);
    s.pane(front+0.24,2.32,centre+1.19,1,0,0.09,0.19,C.gold,0.9);
    [...'MONT-ROYAL'].forEach((letter,i) => {
      for (const path of letters[letter].split(' ')) {
        const z = n => centre+0.96-i*0.2-Number(path[n])*0.034;
        const y = n => 2.53-Number(path[n])*0.037;
        for (let j=0; j<path.length-2; j+=2) {
          const u=z(j), v=y(j+1), r=z(j+2), t=y(j+3);
          const k=0.016/Math.hypot(r-u,t-v), a=(t-v)*k, b=(u-r)*k;
          const p=(q,h)=>[front+0.38,h,q];
          s.face([p(u+a,v+b),p(r+a,t+b),p(r-a,t-b),p(u-a,v-b)],[1,0,0],C.bulb,0.86);
        }
      }
    });
  }
}
