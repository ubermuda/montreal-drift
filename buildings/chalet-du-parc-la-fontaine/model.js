// The two curved approaches are part of the surveyed outline. Pair their
// outer and inner vertices to slope the walks down to the pond landings.
export default function model({ s, outline, height, C, rect }) {
  const brick = 0xac8270, metal = 0x396462;
  s.prism(outline, 0, .49, C.rubble, C.trim);
  const hall = [9,10,11,12,28,29,30,31,32,33].map(i => outline[i]);
  s.prism(hall, .49, 4, brick, C.white);
  s.box(-17, -.25, 4, 7.76, -20.3, 20, brick, null);
  s.box(-17.6, .35, 7.76, 8.1, -20.8, 20.6, metal);
  s.box(-12, 4.2, 4, height-.28, -8.55, 8.55, brick, null);
  s.box(-12.35, 4.55, height-.28, height, -8.9, 8.9, metal);

  // Three banks of glazing on the projecting centre, lower side galleries.
  for (let i = -3; i <= 3; i++) {
    for (const y of [.65, 3.15, 5.65]) {
      const lit = (i+3+y) % 3 < 1.8;
      s.pane(4.2, y, i*2.36, 1, 0, 1.93, 2.12, lit ? C.warm : C.pane, lit ? .65 : 0);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = side * (9.86 + i*2.23);
      s.pane(-.25, 4.28, z, 1, 0, 1.87, 2.75, i%3 ? C.pane : C.warm, i%3 ? 0 : .6);
    }
    for (let i = 0; i < 3; i++) {
      const z = side*(10+i*2.48);
      s.pane(4.2, .61, z, 1, 0, 1.96, 2.67, C.pane);
      s.pane(4.2, 3.37, z, 1, 0, 1.96, .34, C.warm, .6);
      s.bar([4,4,z],[4,5,z],.055,metal);
    }
    s.bar([4,5,side*8.55],[4,5,side*16],.065,metal);
  }
  s.windows(hall, [[1,2.1,'flat']], { every:3, w:1.86, lit:.25, skip:(x,z,nx) => nx > .5 });
  s.windows(rect(-17,-.25,-20.3,20), [[4.55,2.5,'flat']], { every:3, w:2.35, lit:.4, skip:(x,z,nx) => nx > .5 });

  const mid = (i,j) => outline[i].map((v,k) => (v + outline[j][k])/2);
  const nodes = [...outline, mid(36,37), mid(37,38), mid(24,23)];
  for (const pairs of [
    [[9,33],[8,34],[7,35],[6,36],[5,41],[4,37],[3,42],[2,38]],
    [[12,28],[13,27],[14,26],[15,25],[16,24],[17,43],[18,23]],
  ]) {
    const point = (i,y) => [nodes[i][0],y,nodes[i][1]];
    const level = i => 4 - 3.5*i/(pairs.length-1);
    for (let i = 1; i < pairs.length; i++) {
      const [a,b] = pairs[i-1], [c,d] = pairs[i];
      const h = level(i-1), k = level(i);
      s.face([point(a,h),point(b,h),point(c,k)], [0,1,0], C.white);
      s.face([point(b,h),point(d,k),point(c,k)], [0,1,0], C.white);
      for (const [u,v,sign] of [[a,c,1],[b,d,-1]]) {
        const [x,z] = nodes[u], [X,Z] = nodes[v];
        const dir = sign * (a < 10 ? 1 : -1);
        s.face([point(u,.48),point(v,.48),point(v,k),point(u,h)], [dir*(Z-z),0,dir*(x-X)], brick);
        s.bar(point(u,h+1),point(v,k+1),.075,metal);
        s.bar(point(u,h),point(u,h+1),.055,metal);
        if (i === pairs.length-1) s.bar(point(v,k),point(v,k+1),.055,metal);
      }
    }
  }
}
