// MTL-90. Wall coordinates run left to right as seen from the street.
// Ground heights, including the garage cut, are supplied by the site.
import { C, chance } from './shape.js';
import { outside } from './plain.js';

const iron = 0x302e43;
const finishes = {
  red:0x9e5148, rose:0xae655c, rust:0x984636, pink:0xca8b86,
  brown:0x83493e, scarlet:0x983937, umber:0x845448, sand:0xc19d75,
  graphite:0x535266, stone:C.stone, white:C.white, blue:0x425579, wood:C.wood, iron,
};

function tools(s,{point,nx,nz}) {
  const at = (u,y,d)=>{ const [x,z]=point(u,d); return [x,y,z]; };
  function rect(u,w,a,b) {
    return [point(u-w/2,a),point(u+w/2,a),point(u+w/2,b),point(u-w/2,b)];
  }
  function slab(u,w,y,h,d,c,back=0,top=C.snow) {
    s.prism(rect(u,w,back,d),y,y+h,c,top);
  }
  function panel(u,w,y,h,d,c,g=0) {
    const a=u-w/2,b=u+w/2;
    s.face([at(a,y,d),at(b,y,d),at(b,y+h,d),at(a,y+h,d)],[nx,0,nz],c,g);
  }
  function glass(u,w,y,h,frame=iron,split=.5) {
    const r=chance(...point(u,0),Math.floor(y));
    panel(u,w+.12,y-.06,h+.12,.08,frame);
    panel(u,w,y,h,.105,r>.76 ? C.warm : r>.62 ? C.cool : C.pane,r>.62 ? .35 : 0);
    if(split) panel(u+w*(split-.5),.065,y,h,.13,frame);
    panel(u,w,y+h*.36,.055,.14,frame);
  }
  function gallery(u,w,y,colour,glazed=false,depth=1.28) {
    slab(u,w,y-.15,.16,depth,colour);
    if(glazed) panel(u,w,y+.08,.42,depth-.04,0x84849e);
    panel(u,w,y+.91,.066,depth,colour);
    panel(u,w,y+.11,.05,depth,colour);
    const n=glazed?3:Math.ceil(w/.25);
    for(let i=0;i<=n;i++) panel(u+(i/n-.5)*(w-.06),.045,y,.92,depth+.02,colour);
    for(const x of [u-w/2,u+w/2]) s.bar(at(x,y+.94,0),at(x,y+.94,depth),.032,colour);
  }
  return {at,rect,slab,panel,glass,gallery,rail:(a,b,c)=>s.bar(a,b,.035,c)};
}

function entrance(t,u,site,base,low,block) {
  const {slab,panel,rect,at}=t;
  const {steps,style}=site;
  const width={bo:2.6,rouen:1.42,zinc:2.05,ontario:1.45,plex:1.46,ochre:1.6}[style];
  const trim=site.trim?finishes[site.trim]:style==='zinc'||style==='rouen'?C.trim:iron;
  const w=width-.32;
  panel(u,width,base,2.53,.15,iron);
  panel(u,w,base,2.31,.17,trim);
  panel(u,w-.16,base+.42,1.75,.19,C.pane);
  panel(u,w-.08,base+2.32,.15,.19,C.warm,.45);
  panel(u+.31*w,.055,base+.82,.44,.21,C.gold);
  if(w>1.35) panel(u,.07,base,2.31,.22,trim);
  if(!['plex','ontario'].includes(style)) slab(u,width+.32,base+2.58,.17,.86,trim);
  const depth=style==='bo'?2.2:.78;
  for(let i=0;i<steps;i++) {
    const edge=depth+(i+1)*.3;

    const y=base-i*.155;
    slab(u,width,y-.13,.13,edge,C.pale,i?edge-.3:0);
    if(style!=='rouen') slab(u,width-.06,low,y-.13-low,edge-.04,C.rubble,i?edge-.3:0,null);
  }
  const end=depth+steps*.3;
  block(rect(u,width,0,end));
  if(steps>=3 || style==='rouen') for(const side of [-1,1]) {
    const x=u+side*width/2;
    const rail=(d,y)=>at(x,y,d);
    const a=rail(depth,base+.86), b=rail(end,base+.86-steps*.155);
    t.rail(rail(depth,base),a,trim);
    t.rail(rail(end,base-steps*.155),b,trim);
    t.rail(a,b,trim);
    if(!site.ramp && style!=='bo') t.rail(rail(.04,base+.86),a,trim);
  }
}

// An open, collision-backed second entrance. The curve flares away from the
// lower walk. On the return flight the bottom of the stair comes back in.
function upperStair(s,p,t,y,ground,block) {
  const {site,door:u,front,upper}=p;
  const {panel,at,slab}=t;
  const colour=finishes[site.trim], side=site.flight==='left'?-1:1;
  panel(u,1.14,y,2.35,.16,colour);
  panel(u,.91,y+.44,1.64,.18,C.pane);
  panel(u,.99,y+2.09,.2,.19,C.pale);
  slab(u,2.64,y-.13,.14,1.43,colour);
  panel(u,2.64,y+.93,.07,1.43,colour);
  for(let j=-6;j<=6;j++) panel(u+j*.213,.05,y,.94,1.46,colour);
  if(!upper) return;
  const turn=site.flight==='switch', curve=site.flight!=='straight';
  const foot=ground(...upper);
  const path=q=>{
    const offset=turn ? 2.94-Math.abs(q-.5)*(q<.5?3.36:5.68)
      : 1.26+1.34*q+(curve?.8*Math.sin(Math.PI*q):0);
    return [u+side*offset,1+3.7*q];
  };
  if(turn) {
    slab(u+2.92,1.06,(y+foot)/2-.16,.16,3.15,C.steel,2.51);
    for(const x of [u+2.49,u+3.33]) slab(x,.1,foot,(y-foot)/2,2.87,C.steel,2.77,null);
  }
  const n=20;
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n,[x,d]=path(a),[X,D]=path(b);
    const h=y+(foot-y)*a,H=y+(foot-y)*b;
    const edge=(x,d,r)=>front.point(x+r*.51,d);
    const ring=[edge(x,d,-1),edge(X,D,-1),edge(X,D,1),edge(x,d,1)];
    s.prism(ring,h-.075,h,iron,C.tin);
    if(i%5===0) {
      const [xx,dd]=path((i+5)/n);
      block([edge(x,d,1),edge(xx,dd,1),edge(xx,dd,-1),edge(x,d,-1)]);
    }
    for(const r of [-1,1]){
      const start=at(x+r*.51,h+.89,d);
      if(i%3===0) t.rail(start,at(x+r*.51,h,d),iron);
      if(i%2===0){
        const [xx,dd]=path((i+2)/n);
        t.rail(start,at(xx+r*.51,2*H-h+.89,dd),iron);
      }
    }
  }
}

function duplex(s,p,t,base,rise,roof,ground,block) {
  const {site,door,front}=p, L=front.length;
  const {panel,slab,glass,gallery}=t;
  const trim=finishes[site.trim];
  if(site.floors===3) {
    gallery(L*.24,L*.46,base,iron);
    for(let k=1;k<=2;k++) gallery(L*.24,L*.39,base+k*rise,iron);
    for(let k=0;k<3;k++){
      glass(L*.24,1.75,base+k*rise+.18,2.06,iron);
      glass(L*(k?.77:.55),1.49,base+k*rise+.81,1.32,C.trim);
    }
    slab(door,1.88,base+2.62,.41,.6,C.slate);
    return;
  }
  slab(L/2,L,roof-.36,.32,.27,site.trim==='iron'?C.bronze:C.trim);
  for(let j=.2;j<L;j+=.53) panel(j,.09,roof-.4,.28,.29,C.pale);
  for(const u of [L*.17,L*.83]) {
    if(Math.abs(u-door)<1.25) continue;
    for(let k=0;k<2;k++) {
      const y=base+k*rise+.56;
      glass(u,1.05,y,1.82,trim,0);
      slab(u,1.28,y-.14,.105,.19,C.pale);
      for(let j=-2;j<=2;j++) panel(u+j*.25,.24,y+1.96-.018*j*j,.14,.1,C.bronze);
    }
  }
  upperStair(s,p,t,base+rise,ground,block);
  if(site.trim==='white'||site.trim==='blue') for(const side of [-1,1]) {
    slab(door+side*1.19,.13,base,rise,1.34,C.white,1.2,null);
  }
}

function rouen(t,p,w,y,rise,roof) {
  const {panel,glass,slab}=t, L=w.length;
  const main=w===p.front;
  const projected=p.site.bays===4;
  if(main) {
    const u=p.door;
    slab(L/2,projected?L:3.44,roof-.14,.54,.14,finishes.red);
    panel(u,1.93,y,roof-y-.35,.045,C.tin);
    for(const side of [-1,1]) slab(u+side*.98,.16,y,roof-y-.14,.32,finishes.red);
    for(let i=0;i<21;i++) panel(u,1.93,y+.22+i*.43,.065,.064,C.pale);
    for(let k=1;k<3;k++) glass(u,1.37,y+k*rise+.4,1.86,C.trim);
  }
  const xs=main ? projected?[L*.77]:[L*.17,L*.83] : [L/2];
  for(const u of xs) {
    const width=main && projected?1.16:Math.min(3,L*.74);
    if(width>2) panel(u,width+.1,y+1.14,2*rise,.031,0xa99c9f);
    glass(u,width,y+.07,.86,C.trim);
    for(let k=0;k<3;k++) glass(u,width,y+k*rise+1.32,Math.min(1.92,rise-1.37),C.trim);
  }
}

function bo(t,p,base,rise,roof,ground) {
  const {panel,slab,glass,gallery}=t;
  const L=p.front.length, span=L/23;
  const bottom=ground(...p.garage);
  panel(p.site.garage,5.8,bottom,base+1.18-bottom,.18,iron);
  for(let y=bottom+.18;y<base+1.1;y+=.19) panel(p.site.garage,5.63,y,.038,.21,C.slate);
  slab(p.site.garage,6.42,base+1.16,.31,.4,C.pale);
  for(let j=0;j<23;j++) {
    const u=span*(j+.5);
    const balcony=[0,3,5,7,9,13,15,17,19,22].includes(j);
    const rib=[4,6,8,11,14,16,18].includes(j);
    if(rib) {
      panel(u,2.31,base,roof-base-.19,.035,iron);
      slab(u,span,roof-.19,.49,.18,finishes.red);
      for(let k=1;k<4;k++) for(let i=0;i<5;i++) panel(u,2.28,base+k*rise-.34+i*.16,.039,.05,C.slate);
    }
    for(let k=0;k<4;k++){
      if(!k && (j===11 || j===20 || j===21)) continue;
      const y=base+k*rise;
      glass(u,balcony?2.55:rib?1.75:2.22,y+(balcony?.09:.64),balcony?2.36:1.72);
      if(balcony) gallery(u,3.12,y,iron,false,1.55);
    }
  }
  for(let i=0;i<5;i++) slab(L-4.64,9.24,roof-.3,.09,.5+i*.46,iron,.38+i*.46,null);
}

// Grey masonry on Viau, then around the Saint-Clément / Ontario corner.
function zinc(t,p,w,base,rise,roof) {
  const {panel,glass,slab,gallery}=t;
  const L=w.length;
  const u=w===p.front?p.door:w===p.second?.wall?p.second.u:null;
  if(u!==null) {
    const width=Math.min(2.59,L);
    panel(u,width,base,roof-base-.2,.04,C.pale);
    for(let x=.09;x<width;x+=.27) panel(u-width/2+x,.055,base,roof-base-.2,.055,C.tin);
    glass(u-.39,.74,base+3.23,rise*1.54,iron,0);
    glass(u+.55,.72,base+3.3,1.23);
    glass(u+.55,.72,base+3.3+rise,1.23);
  }
  const n=Math.max(1,Math.round(L/2.81)),span=L/n;
  for(let i=0;i<n;i++) {
    const x=(i+.5)*span;
    if(u!==null && Math.abs(x-u)<2.12) continue;
    const walk=L<4 ? w!==p.front && !p.second : i===1 || i===n-1;
    if(walk) panel(x,span,base,roof-base-.37,.03,finishes.umber);
    else panel(x,span,base-.18,rise+.42,.025,finishes.sand);
    glass(x,span*.59,base+.06,.75);
    for(let k=0;k<3;k++) {
      const y=base+.92+k*rise;
      glass(x,span*.69,y+(walk?.06:.46),walk?2.16:1.59,iron,.73);
      if(walk) gallery(x,span-.11,y,C.steel,true);
    }
  }
  if(p.site.screen && L>4) for(let k=0;k<3;k++) {
    for(let i=0;i<5;i++) slab(L-1.34,2.68,base+1+k*rise+i*.18,.074,1.44,iron,1.36,null);
  }
}

function ochre(t,p,base,rise,roof) {
  const {panel,glass}=t,L=p.front.length,u=p.door;
  panel(L/2,L,base+.14,roof-base-.15,.021,finishes.sand);
  panel(u,3.45,base-.42,roof-base+.41,.03,finishes[p.site.finish]);
  panel(L/2,L,base-.16,.15,.042,C.trim);
  panel(u-1.21,.99,base+.73,rise*2.73,.058,iron);
  for(let k=0;k<3;k++) {
    glass(u-1.21,.83,base+k*rise+1.17,1.31,iron,0);
    if(k) glass(u,.8,base+k*rise+.25,1.12,iron,0);
  }
  for(const x of [u-4.28,u+4.28]) {
    if(x<1.38 || x>L-1.38) continue;
    panel(x,4.1,base+2*rise,roof-base-2*rise-.04,.043,finishes.umber);
    panel(x,4.16,base+2*rise,.135,.06,C.trim);
    glass(x,2.22,base-.82,.62);
    for(let k=0;k<3;k++) glass(x,2.32,base+k*rise+.48,1.63,iron,.76);
  }
}

function ontario(t,L,base,rise) {
  const {panel,slab,glass}=t;
  panel(L/2,L,base-.4,rise+.3,.028,finishes.umber);
  slab(L/2,L,base+rise-.5,.56,.46,iron);
  for(const u of [L*.16,L*.84]) {
    glass(u,2.47,base+.22,2.31);
    slab(u-1.48,.31,base,rise-.5,.64,finishes.umber);
    slab(u,1.88,base,.83,.95,finishes.umber,.73);
  }
  for(let k=1;k<=2;k++) {
    const y=base+k*rise+.55;
    panel(L/2,L*.74,y,1.75,.053,iron);
    for(let i=0;i<4;i++) glass((i+.5)*L/4,i===0||i===3?2.37:1.41,y,1.75);
  }
}

function roofDetails(s,p,roof) {
  const {site,front,ring}=p;
  const {point,length:L}=front;
  if(site.curve || site.style==='bo'){
    const right=site.curve==='right';
    const span=site.curve?4:7, offset=right?L-span:0;
    // Quarter-round metal cap at the park end.
    for(let j=0;j<8;j++) {
      const a=j/8,b=(j+1)/8;
      const h=roof+(site.curve?-2.6:0)+.36+2*Math.sqrt(1-(1-a)**2);
      const x=offset+span*(right?1-a:a), X=offset+span*(right?1-b:b);
      s.prism([point(x,.25),point(X,.25),point(X,-6),point(x,-6)],h-2.45,h,C.tin);
    }
  }
  if(site.style==='lane') return;
  if(site.style==='bo') {
    slabRoof(11,8,3.8);
    slabRoof(42,7.5,2.95);
  }
  function slabRoof(x,w,depth) {
    s.prism([point(x-w/2,-depth),point(x+w/2,-depth),point(x+w/2,-depth-3.9),point(x-w/2,-depth-3.9)],roof,roof+1.12,C.slate);
  }
  for(let u=2;u<L;u+=5.7) {
    const [x,z]=point(u,-5);
    if(outside(ring,x,z)>-1.3) continue;
    const size=site.floors===2?.25:.62;
    s.box(x-size,x+size,roof,roof+.39,z-.39,z+.39,C.steel);
    s.box(x+.7,x+.93,roof,roof+.68,z+.4,z+.62,C.tin);
  }
}

export function drawViau(s,p,plans,ground,block) {
  const {site,ring,front,landing,top,door}=p;
  const {style,steps,floors}=site;
  const grade=ground(...landing),base=grade+steps*.155;
  const low=Math.min(grade,...ring.map(q=>ground(...q)),p.garage?ground(...p.garage):grade)-.42;
  const roof=grade+top;
  const rise=(roof-base-(site.attic||site.curve?3.1:.26))/floors;
  const colour=finishes[site.finish];
  s.prism(ring,low,roof,colour);
  roofDetails(s,p,roof);
  for(const w of p.walls) {
    const L=w.length, main=w===front;
    if(L<1.51 || (!main && plans.some(other=>other!==p && outside(other.ring,...w.point(L/2,.26))<0))) continue;
    const facing=w.nx*front.nx+w.nz*front.nz;
    const t=tools(s,w);
    const {panel,slab,gallery}=t;
    const rear=facing<-.86;
    if(style==='lane') {
      if(main) {
        const colour=site.id.endsWith('iplnh0')?iron:C.tin;
        panel(L/2,L,grade,top,.02,C.white);
        panel(L/2,L-.63,grade,2.55,.08,colour);
        for(let k=1;k<6;k++) panel(L/2,L-.63,grade+k*.42,.042,.11,C.slate);
      }
      continue;
    }
    if(style==='bo') panel(L/2,L,low,base+rise-low,.021,C.pale);
    if(main || w===p.second?.wall) {
      if(main) entrance(t,door,site,base,low,block);
      if(w===p.second?.wall) entrance(t,p.second.u,site,base,low,block);
    }
    if(site.attic && L>3) {
      panel(L/2,L,roof-2.75,2.71,.04,C.trim);
      slab(L/2,L,roof-.16,.18,.48,C.slate);
      for(let x=1.46;x<L-1;x+=3.12) t.glass(x,1.82,roof-2.21,1.36);
    }
    if(facing>.84) {
      if(style==='rouen') rouen(t,p,w,base,rise,roof);
      if(style==='bo') bo(t,p,base,rise,roof,ground);
      if(style==='zinc') zinc(t,p,w,base,rise,roof);
      if(style==='plex' && main) duplex(s,p,t,base,rise,roof,ground,block);
      if(style==='plex' && !main) {
        for(let k=0;k<floors;k++) t.glass(L/2,1.07,base+k*rise+.58,1.78,iron,0);
        slab(L/2,L,roof-.36,.32,.29,C.pale);
      }
      if(style==='ochre') ochre(t,p,base,rise,roof);
      if(style==='ontario') ontario(t,L,base,rise);
      continue;
    }
    if(style==='bo' && !rear) panel(L/2,L,base,rise*4,.036,C.pale);

    if(L<2.15) continue;
    const n=Math.ceil(L/4.6);
    for(let j=0;j<n;j++) {
      const x=L*(j+.5)/n;
      for(let k=0;k<floors;k++) {
        const y=base+k*rise;
        const balcony=rear && j%2===0 && k>0 && L/n>2.5;
        panel(x,Math.min(1.62,L/n*.69),y+(balcony?.03:.77),balcony?2.2:1.47,.11,C.pane);
        if(balcony) {
          slab(x,2.48,y-.12,.14,1.1,iron);
          panel(x,2.48,y+.11,.83,1.1,C.slate);
        }
      }
    }
    if(style==='zinc' && site.screen && L>6 && !rear) {
      for(let k=0;k<3;k++) gallery(1.51,2.99,base+.9+k*rise,C.steel,true);
    }
  }
}
