import { GLYPHS } from '../pixeltext.js';

const routes = { 0: 0x97ce47, 1: 0x1ab984, 2: 0xff9328, 4: 0xffdc55, 5: 0x4898ff };

// A local horizontal coordinate runs left to right as seen from the sidewalk.
export function doorway({ s, C }, station, site, [x,z,nx,nz,w], index, trim) {
  const rem = station.lines[0] === 0;
  const inset = site.mode === 'inset';
  const black = 0x201d38;
  const point = (u,h,d) => [x+nz*u+nx*d,h,z-nx*u+nz*d];
  const pane = (u,y,width,height,colour,d,light=0) => {
    const [a,,b] = point(u,y,d-0.12);
    s.pane(a,y,b,nx,nz,width,height,colour,light);
  };
  const slab = (u,y,width,height,depth,colour,top) => {
    const ring = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b]) => {
      const [px,,pz] = point(u+a*width/2,0,b*depth);
      return [px,pz];
    });
    s.prism(ring,y,y+height,colour,top);
  };
  const width = Math.min(6.4,w);
  const count = Math.max(1,Math.min(4,Math.floor(width/1.25)));
  const bay = (width-0.26)/count;
  const height = 2.43;
  if (inset) {
    slab(0,0,width,3.36,0.19,trim,C.snow);
    for (const side of [-1,1]) slab(side*(width/2-0.085),0,0.17,3.32,0.38,trim,C.pale);
  }
  pane(0,0.025,width-0.15,height,black,0.23);
  for (let k=0;k<count;k++) {
    const u=bay*(k-(count-1)/2);
    pane(u,0.04,bay-0.045,height-0.06,rem?C.white:C.trim,0.26,0.08);
    pane(u,0.29,bay-0.23,1.95,rem?0x426379:0x493754,0.3,0.3);
    pane(u,1.02,bay-0.23,0.145,rem?C.white:C.gold,0.34,0.88);
    pane(u+bay*0.26*(k%2?1:-1),0.83,0.075,0.61,C.pale,0.37);
  }
  slab(0,3.04,width+0.18,0.16,inset?0.96:0.58,trim,C.snow);
  pane(0,2.42,width,0.62,black,0.31);
  if (rem) {
    // Projecting entry canopy with a lit edge and two suspended ties.
    slab(0,3.22,width+0.49,0.19,1.58,C.steel,C.snow);
    pane(0,3.235,width+0.46,0.096,routes[0],1.6,0.93);
    for (const side of [-1,1]) {
      const u = side*(width/2-0.12);
      if (!inset && site.height>4.6) s.bar(point(u,3.41,1.4),point(u,4.52,0.15),0.041,C.pale);
      pane(side*(width/2-0.065),0.06,0.105,2.33,C.pale,0.4,0.35);
    }
  }
  const colours = station.lines.map(line => routes[line]);
  const offset = Math.min(0.18,width/9);
  colours.forEach((colour,i) => {
    const [a,b,c] = point(-width/2+offset*1.3+i*offset*1.8,2.73,0.35);
    s.disc(a,b,c,nx,nz,offset*0.78,colour,0.94,10,0);
  });
  // One full wordmark per side. Compress successive lit pixels into a single face.
  let name = station.name.toUpperCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('Œ','OE').replaceAll('–','-');
  if (index>1 || width<2.6) name = rem ? 'REM' : 'METRO';
  if (name.length>25) name='LONGUEUIL';
  const start = -width/2+offset*(colours.length*1.8+1);
  const dot = Math.min(0.052,(width/2-start-0.11)/(name.length*6));
  const first = (start+width/2-0.12-dot*name.length*6)/2;
  [...name].forEach((letter,i) => {
    const rows = GLYPHS[letter];
    if (!rows) return;
    for (let row=0;row<7;row++) {
      const bits=parseInt(rows[row],32);
      for (let j=0;j<5;) {
        if (!(bits & (16>>j))) { j++; continue; }
        const left=j++;
        while (j<5 && (bits & (16>>j))) j++;
        pane(first+(6*i+(left+j)/2)*dot,2.73+(2.5-row)*dot,(j-left)*dot,dot,C.bulb,0.38,0.95);
      }
    }
  });
  if (inset || site.style==='ochre') {
    const u = width/2-0.19;
    pane(u,2.41,0.48,0.59,rem?0x476828:C.blue,0.42,0.7);
    pane(u,2.59,0.065,0.3,C.bulb,0.46,1);
    for (const side of [-1,1]) s.bar(point(u,2.55,0.47),point(u+side*0.14,2.69,0.47),0.032,C.bulb,1);
  }
}
