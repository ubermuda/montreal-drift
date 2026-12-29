import { doorway } from './doors.js';
import { roofDetails, stair } from './roofs.js';

// Wall, fascia and glazing. Differences in the proportions and construction of
// each pavilion are carried by the surveyed ring and its architectural profile.
const palette = {
  vault: [0xa44f43,0xce7760,0x54758c], charcoal: [0x393849,0x68637c,0x55637d],
  trellis: [0x40334c,0x37394c,0x627792], lattice: [0x303449,0x48435d,0x648398],
  split: [0x968b95,0xb8adad,0x4b596d], peak: [0xa24840,0x443341,0x615270],
  gallery: [0x998698,0xc6b9be,0x556687], colonnade: [0x887b90,0xada4af,0x354564],
  silver: [0x8693a2,0xc8cbd7,0x507484], copper: [0x594552,0xc86b42,0x446079],
  lantern: [0xaaa2b1,0xd0c8d4,0x5d7599], curtain: [0x505964,0xc2b9c5,0x7592ab],
  rainbow: [0x908293,0xbeb0af,0x536486], drum: [0x786c74,0xada1a8,0x406678],
  blue: [0x978ca2,0x46699d,0x698aa6], ochre: [0x766879,0xe5aa3e,0x3d5572],
  honey: [0x917455,0xd1a262,0x626d83], limestone: [0x8b8192,0xbdb3bd,0x4e6682],
  wedge: [0x92848a,0xb4a4af,0x435269], enamel: [0x786d71,0xa9ac7d,0x416a78],
  deep: [0x837581,0xa18f96,0x425474], concrete: [0x786b7e,0xa7a1ac,0x515c7c],
  pier: [0x897985,0xbbaeb5,0x45647e], truss: [0x768293,0xc4c7d4,0x487786],
  wing: [0x624856,0x898597,0x3f5571], terminal: [0x69617b,0xa2a5bb,0x577496],
  olive: [0x7a7155,0xb1ac87,0x535c69], rust: [0x993f30,0xb36749,0x505674],
  granite: [0x706577,0x978797,0x39364b], stone: [0x9a91a6,0xcac0d4,0x477675],
  brick: [0x92575c,0x71465a,0x4d5069], portal: [0x7b7080,0xaba1b2,0x414c66],
  round: [0x965256,0xc4a995,0x555970], coral: [0x918895,0xd0463b,0x435975],
  prism: [0x897e90,0xadb2c1,0x55849a], clay: [0x995050,0xbc7763,0x485b70],
  terracotta: [0x975448,0xb67151,0x575468], ribs: [0x978798,0xc3b6b9,0x405776],
  tile: [0x514753,0x908498,0x486584], green: [0x78877e,0x9c978a,0x3f6e78],
  clock: [0x978481,0xc0b1a5,0x4a4862], fluted: [0x8d8788,0xb6937e,0x456073],
  diagonal: [0x857770,0xb6a796,0x496679], wave: [0x976263,0xb6a39d,0x536e8c],
  rem: [0x79879b,0xd6dce7,0x678fa1], elevated: [0x74778e,0xc2cbd7,0x537e98],
  lift: [0x727994,0xb6b8c4,0x608ea1], bronze: [0x664855,0x997868,0x645977],
  steel: [0x545368,0xb7bdcc,0x537692], white: [0xaba5b0,0xcfcada,0x4e5974],
  grid: [0x765665,0xa2817f,0x52556b], plinth: [0x76657b,0x9b8b9c,0x436080],
  ribbon: [0x706676,0xc5b9c0,0x54607f],
};

export function drawStation(kit, station, site) {
  const { s, outline, height, C } = kit;
  const { style, doors, mode } = site;
  if (style==='guimard' || style==='stair' && mode==='addition') return stair(kit,style);
  const [wall, trim, pane] = palette[style] ?? [C.stone,C.trim,0x516589];
  const rem = station.lines[0]===0;
  const roof = Math.max(height,3.65);
  const deep = ['colonnade','deep','concrete','stone','limestone','portal','pier','granite'].includes(style);
  const eaves = Math.max(3.21,roof-(deep?1.11:rem?0.55:0.42));
  const edgeList = outline.map(([x,z],i) => {
    const [u,v]=outline[(i+1)%outline.length];
    return { x,z,dx:u-x,dz:v-z,length:Math.hypot(u-x,v-z) };
  });
  if (mode!=='inset') {
    s.prism(outline,0,eaves,wall,null);
    s.prism(outline,eaves,roof,trim,null);
    s.prism(outline,roof,roof+0.13,C.slate);
    // Maintain a bounded glazing budget on long platforms and irregular terminals.
    const perimeter = edgeList.reduce((a,b)=>a+b.length,0);
    const pitch = Math.max(rem?2.65:1.75,perimeter/(doors.length>3?60:88));
    edgeList.forEach(({x,z,dx,dz,length},edge) => {
      if (length<1.18) return;
      const nx=-dz/length,nz=dx/length;
      const count=Math.max(1,Math.round(length/pitch)), w=length/count;
      const room = style==='brick' && height>10;
      const band = Math.min(eaves-0.14,room?3.65:rem?4.38:6.7);
      const piers = ['colonnade','pier','ribs','terminal','fluted','granite'].includes(style);
      const opening = doors.some(([a,b])=>Math.abs((a-x)*nx+(b-z)*nz)<0.45);
      if (!opening && ['brick','rust','clay','terracotta','granite','split','wedge'].includes(style) && edge%2) return;
      for (let i=0; i<count; i++) {
        const t=(i+0.5)/count, a=x+dx*t, b=z+dz*t;
        const light=(i+edge*3)%7<2;
        const width=w-(piers?0.32:0.095);
        const panel = (y,h,col,glow=0,off=0,size=width) =>
          s.pane(a+nx*off,y,b+nz*off,nx,nz,size,h,col,glow);
        panel(0.17,band-0.17,light?0x98675c:0x313753,light?0.4:0.17);
        panel(2.28,band-2.28,i%3?pane:0x72849d,0.26,0.04);
        if (light) panel(2.09,0.105,C.warm,0.9,0.07,width*0.87);
        if (piers || style==='ochre') {
          const u=x+dx*i/count,v=z+dz*i/count;
          s.bar([u,0,v],[u,eaves,v],0.13,trim);
        }
        if (rem && eaves>4.72) {
          panel(4.43,eaves-4.5,i%4?pane:0x87a3b3,0.28);
          panel(4.55,0.13,C.cool,0.42,0.055);
          if (i%3===0) panel(4.54,eaves-4.55,trim,0.1,0.085,0.14);
        } else if (room) {
          for (let y=4.32;y<eaves-1.6;y+=3.12) {
            const on = (i+edge+Math.floor(y))%4===0;
            panel(y,1.6,on?C.warm:C.pane,on?0.75:0,0,width*0.68);
          }
        }
      }
      if (style==='lattice' || style==='trellis' || style==='ribs' || style==='fluted') {
        const n=Math.ceil(length/0.64);
        for (let i=0;i<n;i++) {
          const t=(i+0.5)/n;
          s.pane(x+dx*t,eaves,z+dz*t,nx,nz,0.17,roof-eaves,C.dark);
        }
      }
    });
    roofDetails(kit,site,edgeList,roof,trim);
  }
  doors.forEach((door,i)=>doorway(kit,station,site,door,i,trim));
}
