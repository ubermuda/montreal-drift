// Details visible at driving speed. Coordinates are local metres, +x towards the first door.
export function roofDetails({s,C,outline},site,edges,h,trim) {
  const { style } = site;
  const longest = edges.reduce((a,b) => a.length>b.length?a:b);
  const {x,z,dx,dz,length} = longest;
  const at = (t,y,d=0) => [x+t*dx-d*dz/length,y,z+t*dz+d*dx/length];
  const front = site.doors[0];
  const rib = (from,to,r,c) => s.bar(from,to,r,c);
  const edge = (a,b,r,c) => rib(at(0,a,b),at(1,a,b),r,c);
  if (style==='vault') {
    // Repeated red barrel vaults at Angrignon. Vendôme has a single blue arcade.
    const red = length>50;
    const barrel = (a,b,centre,r,colour) => {
      const p=(u,i)=>[u,h+0.17+r*0.66*Math.sin(i*Math.PI/10),centre+r*Math.cos(i*Math.PI/10)];
      for (let i=0;i<10;i++) {
        s.face([p(a,i),p(b,i),p(b,i+1),p(a,i+1)],[0,1,0],i<2||i>7?colour:C.snow);
        for (const u of [a,b]) {
          s.face([p(u,i),p(u,i+1),[u,h+0.14,centre]],[u===a?-1:1,0,0],0x506888,0.31);
          rib(p(u,i),p(u,i+1),0.11,colour);
        }
      }
    };
    if (red) {
      for (let i=0;i<6;i++) barrel(-49,-12.9, -12+i*8.54,4.18,0xc44735);
      barrel(-12.8,54,-11.13,2.62,0xc44735);
    } else {
      for (let i=-1;i<=1;i++) barrel(-8.5,6.9,i*8,3.95,0x476aaa);
    }
  }
  if (style==='rainbow') {
    [0xdc4350,0xf58828,0xf6cf42,0x32a573,0x477fd7,0x9751ae].forEach((c,i)=>{
      const u=3.77-i*0.67;
      s.box(3.49,3.99,3.12,h+0.38,u-0.23,u+0.23,c,C.snow);
      s.pane(3.97,3.18,u,1,0,0.37,h-2.9,c,0.73);
    });
  }
  if (style==='peak') {
    // Splayed red triangles on either side of the LaSalle entrance.
    s.gable(-6.85,7,-5.14,5.14,h+0.13,h+2.64,'x',C.snow,0x653846);
    for (const d of [-1,1]) {
      s.face([[7.06,0,6.6*d],[7.06,0,4.45*d],[7.06,h+2.54,0]],[1,0,0],0xb2443a);
      rib([7.1,h+2.65,0],[7.1,3.63,d*5.18],0.14,C.slate);
    }
  }
  if (style==='prism' || style==='diagonal') {
    const inset = style==='prism'?0.46:0.24;
    const high = h+(style==='prism'?3.35:1.68);
    s.prism(outline,h+0.14,high,0x658598,C.snow,inset);
    for (const [a,b] of outline) rib([a,h+0.14,b],[a*(1-inset),high,b*(1-inset)],0.095,C.trim);
  }
  if (style==='round' || style==='drum') {
    const wide = Math.max(...outline.map(p=>p[1]))>9;
    const r=wide?3.5:2.13;
    s.lathe(0,0,[[r,h+0.13],[r,h+1.07],[r+0.13,h+1.18],[r+0.13,h+1.41],[0,h+1.41]],
      16,[style==='drum'?C.steel:0xa85c50,C.pale,C.trim,C.snow]);
  }
  if (style==='clock') {
    s.box(29,36.1,7.06,h+2.45,-6.1,5.8,C.pale);
    s.box(28.85,36.26,h+2.46,h+2.81,-6.26,5.96,trim);
    s.clock(36.1,10.61,0,1,0,1.48);
    for (let u=-14;u<15;u+=3.1) s.box(35.73,36.13,0,7.61,u-0.23,u+0.23,trim);
  }
  if (style==='wave') {
    const n=Math.ceil(length/1.65);
    for (let i=0;i<n;i++) {
      const p = j => at(j/n,h+0.27+1.15*Math.sin(Math.PI*j/n));
      rib(p(i),p(i+1),0.21,0xa35846);
      rib(at(i/n,h),p(i),0.09,C.trim);
    }
  }
  if (['wedge','split','truss','diagonal','trellis','lattice'].includes(style)) {
    const n=Math.max(2,Math.floor(length/4.5));
    for (let i=0;i<n;i++) {
      const a=at(i/n,0.12,0.17),b=at((i+1)/n,h-0.34,0.17);
      if (style==='wedge'||style==='split') {
        s.face([a,at((i+0.54)/n,0.12,0.17),b],[-dz,0,dx],trim);
      } else {
        rib(a,b,0.093,trim);
        if (style==='truss') rib(at(i/n,h-0.34,0.17),at((i+1)/n,0.12,0.17),0.085,C.white);
      }
    }
  }
  if (style==='lantern'||style==='terracotta'||style==='clay') {
    s.prism(outline,h+0.14,h+1.36,style==='lantern'?0x7298ab:trim,C.snow,0.33);
    edge(h+0.22,0.07,0.106,C.trim);
  }
  if (style==='rem'||style==='elevated') {
    // The long glazed platform has a pale mechanical band and a green light line.
    for (const e of edges) {
      if (e.length<7) continue;
      const nx=-e.dz/e.length,nz=e.dx/e.length;
      const mid=(y,size,col,light)=>s.pane(e.x+e.dx/2+nx*0.12,y,e.z+e.dz/2+nz*0.12,nx,nz,e.length-0.1,size,col,light);
      mid(h-0.53,0.37,C.white,0.16);
      mid(h-0.72,0.15,0x96ce42,0.83);
      if (style==='elevated') {
        mid(4.28,0.42,C.pale,0);
        const count=Math.ceil(e.length/11);
        for (let i=0;i<count;i++) {
          const t=(i+0.5)/count;
          const nearDoor = site.doors.some(([a,b,,,w]) =>
            Math.hypot(e.x+t*e.dx-a,e.z+t*e.dz-b) < w/2+0.6);
          if (nearDoor) continue;
          s.pane(e.x+t*e.dx+nx*0.18,0,e.z+t*e.dz+nz*0.18,nx,nz,0.93,4.65,C.stone);
        }
      }
    }
  }
  if (style==='blue'||style==='ochre'||style==='copper'||style==='coral'||style==='rust') {
    edge(h-0.28,0.06,0.17,trim);
    if (front) {
      const [a,b,nx,nz,w] = front;
      s.pane(a+0.27*nx,3.21,b+0.27*nz,nx,nz,w+0.41,0.39,trim,0.34);
    }
  }
  if (style==='stone'||style==='portal'||style==='granite'||style==='deep') {
    s.prism(outline,h+0.13,h+0.29,C.steel);
    s.prism(outline,h+0.3,h+0.76,trim,C.snow,0.028);
  }
  if (style==='wing'||style==='terminal'||style==='silver') {
    const n=Math.ceil(length/6);
    for (let i=0;i<n;i++) {
      s.face([at(i/n,3.36),at((i+1)/n,3.36),at((i+1)/n,3.8,2.45),at(i/n,3.8,2.45)],[0,1,0],C.snow);
      rib(at(i/n,3.27),at(i/n,3.72,2.45),0.105,C.steel);
    }
    edge(3.77,2.45,0.11,trim);
  }
}

export function stair({s,C,front,back,left,right},style) {
  const green = style==='guimard'?0x458477:C.steel;
  s.box(back,front,0,0.16,left,right,C.slate,C.pane);
  for (let i=0;i<10;i++) {
    const u=front-(front-back)*i/10;
    s.box(u-0.19,u,0.16,0.18,left+0.17,right-0.17,C.stone,C.steel);
  }
  for (const z of [left+0.11,right-0.11]) {
    for (let x=back+0.12;x<front;x+=0.81) s.bar([x,0,z],[x,1.03,z],0.056,green);
    s.bar([back,1,z],[front,1,z],0.075,green);
    const d=Math.sign(z);
    s.bar([front,0,z],[front,2.67,z],0.1,green);
    if (style==='guimard') {
      s.bar([front,2.67,z],[front,3.44,z+d*0.37],0.078,green);
      s.lathe(front,z+d*0.37,[[0,3.33],[0.22,3.49],[0.13,3.8],[0,3.87]],8,0xff6038,{glow:0.95});
      for (let i=0;i<5;i++) {
        const x=back+0.48+0.73*i;
        for (const t of [-1,1]) s.bar([x,0.15,z],[x+t*0.27,0.98,z],0.04,green);
      }
    }
  }
  s.box(front-0.13,front+0.12,2.46,2.92,left,right,green);
  s.pane(front+0.12,2.54,0,1,0,right-left-0.48,0.28,C.warm,0.9);
}
