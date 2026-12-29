// Staggered parallels make the open triangles. Each strut is a ribbon
// tangent to the sphere, visible from both sides through the far wall.
export default function model({ s, outline, C }) {
  s.prism(outline, 0, 0.65, C.steel);
  const count = 24;
  const point = (i, j) => {
    const a = (i + (j % 2) / 2) * 2 * Math.PI / count;
    const b = -0.32 + j * (Math.PI / 2 + 0.32) / 9;
    const r = 39.5 * Math.cos(b);
    return [r * Math.cos(a), 13 + 39.5 * Math.sin(b), r * Math.sin(a)];
  };
  function strut(a, b) {
    const [x,y,z] = a;
    const [u,v,w] = b;
    const normal = [x+u,y+v-26,z+w];
    const cross = [(y-13)*w-z*(v-13), z*u-x*w, x*(v-13)-(y-13)*u];
    const scale = 0.22 / Math.hypot(...cross);
    const edge = (p,d) => p.map((c,k) => c+d*cross[k]*scale);
    const quad = [edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)];
    s.face(quad, normal, C.white, 0.45);
    s.face(quad, normal.map(c => -c), C.tin, 0.24);
  }
  for (let j=0; j<9; j++) for (let i=0; i<count; i++) {
    const p = point(i,j);
    strut(p,point(i+1,j));
    strut(p,point(i,j+1));
    if (j<8) strut(p,point(i+(j%2 ? 1 : -1),j+1));
  }
  for (const [x,z,r,h] of [[-6,0,15,23],[13,-6,9,13],[14,11,7.5,8]]) {
    s.box(x-r,x+r,0.6,h,z-r,z+r,C.slate);
    for (let y=2; y<h-2; y+=5) {
      s.box(x-r-0.4,x+r+0.4,y,y+0.5,z-r-0.4,z+r+0.4,C.trim);
      for (const n of [-1,1]) for (let k=-r+1.5;k<r;k+=3) {
        s.pane(x+n*r,y+0.6,z+k,n,0,2.65,2.7,C.warm,0.65);
        s.pane(x+k,y+0.6,z+n*r,0,n,2.65,2.7,C.cool,0.44);
      }
    }
  }
}
