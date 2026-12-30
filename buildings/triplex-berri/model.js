// 3883–3887 Berri. Looking in from the street, the stair is on the left (+z).
export default function model({ s, outline, height, front: x, C }) {
  const iron = 0x302638;
  const stone = 0xab92a0;
  const eaves = 6.99;
  s.prism(outline, 0, 0.43, C.rubble, null);
  s.prism(outline, 0.43, eaves, 0x88505b, null);
  const attic = outline.map(([a,z]) => [a === x ? a - 0.62 : a, z]);
  s.prism(attic, eaves, height, 0x955863);
  s.face([[x+0.02,0.43,-3.24],[x+0.02,0.43,4.37],[x+0.02,eaves,4.37],[x+0.02,eaves,-3.24]], [1,0,0], stone);
  s.face([[x+0.04,eaves,-3.24],[x+0.04,eaves,4.37],[x-0.6,height,4.37],[x-0.6,height,-3.24]], [1,0.2,0], C.slate);
  for (const z of [-3.24,4.37]) {
    s.face([[x,eaves,z],[x-0.62,height,z],[x-0.62,eaves,z]], [0,0,z], C.slate);
  }
  for (let i=1; i<15; i++) {
    const y = 0.43+i*0.43;
    for (let z=-3.13+(i%2)*0.53; z<4.32; z+=1.06) s.pane(x-0.08,y-0.405,z,1,0,0.021,0.398,0x948392);
    s.pane(x-0.08,y,0.565,1,0,7.6,0.025,0x877180);
  }
  s.box(x-0.65,x+0.25,6.83,7.06,-3.24,4.37,C.dark);
  s.box(x-0.74,x-0.48,height-0.12,height+0.04,-3.24,4.37,C.tin);

  function opening(z, y, width, door, lit) {
    const h = door ? 2.39 : 1.91;
    const half = width/2;
    s.pane(x,y,z,1,0,width+0.2,h+0.11,C.trim);
    s.pane(x+0.03,y,z,1,0,width,h,door ? C.wood : iron);
    s.pane(x+0.06,y+(door ? 0.7 : 0.09),z,1,0,width-0.19,h-(door ? 0.82 : 0.18),lit ? C.warm : C.pane,lit ? 0.68 : 0);
    s.pane(x+0.08,y+h-0.54,z,1,0,width,0.075,iron);
    if (!door) s.pane(x+0.085,y,z,1,0,0.045,h,iron);
    if (door) {
      s.pane(x+0.08,y+0.13,z,1,0,width-0.24,0.4,C.rust);
      s.disc(x+0.1,y+0.92,z-half+0.11,1,0,0.052,C.gold,0.3,6);
    } else {
      s.box(x+0.03,x+0.3,y-0.11,y,z-half-0.17,z+half+0.17,C.pale);
    }
  }
  opening(-1.31,0.94,1.08,false,true);
  opening(0.65,0.55,1.02,true,false);
  opening(2.32,0.94,1.02,false,false);
  opening(-1.31,4.1,1.2,false,true);
  opening(1.84,3.65,1.03,true,true);
  opening(3.03,3.65,1.03,true,false);
  for (const z of [-1.31,2.43]) {
    s.box(x-0.61,x+0.06,7.07,9.56,z-0.84,z+0.84,C.steel,null);
    s.gable(x-0.61,x+0.3,z-1,z+1,9.56,10.19,'x',C.snow,C.dark);
    s.box(x+0.05,x+0.26,9.46,9.56,z-0.9,z+0.9,C.trim);
    opening(z,z>0 ? 7.12 : 7.57,1.18,z>0,z>0);
  }
  // Rear wing and recessed brick court. Levels coincide with the exterior galleries.
  for (const y of [0.35,3.65,7.12]) {
    s.pane(-3.04,y+0.48,2.43,-1,-0.058,1.32,1.66,C.warm,0.47);
    s.pane(-4.89,y,0.42,-0.064,1,1.05,2.26,C.wood);
    s.pane(-4.89,y+0.71,0.45,-0.064,1,0.85,1.37,C.warm,0.56);
    s.pane(-7.32,y+0.42,0.26,-0.064,1,1.15,1.72,C.pane);
    for (const z of [-3.22,-1.13]) s.pane(-9.3,y+0.44,z,-1,-0.022,1.13,1.64,C.pane);
  }
}
