import { planHouse, house, masonry } from './panet-houses.js';
import { C } from './shape.js';
import { blockIndex, blockPlans, drawShell, mountBlock } from './viau-block.js';
import sites from './panet-sites.json' with { type:'json' };

const panet = blockIndex(sites.map(s=>({...s,minDoor:.98,heritage:['church','school','tower'].includes(s.style)})),{
  west:[-.551,.8345], east:[.551,-.8345], visitation:[-.551,.8345], catherine:[-.8345,-.551],
});
export function panetPlans(info,tile) { return blockPlans(info,tile,panet).map(planHouse); }


// Bank samples are centre points of short strips. Clear the apron too.
export function nearPanetDoor(plans,x,z) {
  return plans.some(({site,landing:[u,v]})=>site.style!=='church' && (x-u)**2+(z-v)**2<9);
}

function detail(s,w) {
  const {nx,nz,point}=w;
  const at=(u,y,d)=>{ const [x,z]=point(u,d); return [x,y,z]; };
  const face=(points,c,g=0)=>s.face(points.map(p=>at(...p)),[nx,0,nz],c,g);
  const band=(u,l,y,h,d,c)=>s.prism([point(u-l/2,0),point(u+l/2,0),point(u+l/2,d),point(u-l/2,d)],y,y+h,c);
  const panel=(u,l,y,h,d,c,g)=>face([[u-l/2,y,d],[u+l/2,y,d],[u+l/2,y+h,d],[u-l/2,y+h,d]],c,g);
  return {at,face,band,panel};
}

// The Visitation façade, nave and lower Panet return share one game ring.
function church(s,{front,walls,door,ring},roof,grade) {
  // The transept facing Panet is much lower than the nave. Split at
  // the two re-entrant corners without changing the perimeter at grade.
  const rear=walls.findIndex(w=>w.length>30 && w.nx*front.nx+w.nz*front.nz<-.9);
  const cycle=(i,n)=>Array.from({length:n},(_,k)=>ring[(i+k+ring.length)%ring.length]);
  const wing=cycle(rear-2,6), main=cycle(rear+3,ring.length-4);
  const ledge=grade+10.4;
  s.facade(wing,grade-2,ledge,C.stone,1);
  s.facade(main,grade-2,roof,C.stone,1);
  const back=walls[rear], b=detail(s,back), mid=back.length/2;
  b.band(mid,back.length,ledge-.42,.32,.4,C.trim);
  b.band(mid,back.length,grade+3.46,.32,.33,C.pale);
  for(const side of [-1,1])for(const offset of [5.6,11.72]){
    const x=mid+side*offset;
    for(const u of [x-.82,x+.82]){
      const y=grade+4.01;
      for(const [r,d,c] of [[.79,.06,C.trim],[.63,.12,C.dark],[.49,.16,C.pane]])
        b.face([[u-r,y,d],[u+r,y,d],[u+r,y+3.6,d],[u,y+3.6+1.4*r,d],[u-r,y+3.6,d]],c);
      b.panel(u,1.37,grade+.78,1.84,.1,C.dark);
      for(let j=-3;j<=3;j++)b.panel(u+j*.2,.043,grade+.78,1.84,.14,C.trim);
    }
    b.band(x,4.16,grade+3.84,.17,.32,C.pale);
    b.band(x+side*2.71,.62,grade-.6,10.24,.39,C.trim);
  }
  b.band(mid,5.78,grade-.4,11.27,.47,C.trim);
  for(let j=-2;j<=2;j++)b.panel(mid+j*.83,.38,grade+1,6.32,.5,C.rubble);
  b.panel(mid,.27,grade+7.66,2.61,.52,C.dark);
  b.panel(mid,1.81,grade+9.31,.25,.54,C.dark);
  const {at,face}=detail(s,front);

  const nave=(u,y,d)=>at(door+u,roof+y,d);
  for (const side of [-1,1]) {
    s.face([nave(0,6,0),nave(side*12,0,0),nave(side*12,0,-46),nave(0,6,-46)],[0,1,0],side>0?C.snow:C.tin);
    face([[door,roof+6,0],[door+12*side,roof,0],[door,roof,0]],C.pale);
  }
  s.face([nave(0,6,-46),nave(12,0,-46),nave(-12,0,-46)],[-front.nx,0,-front.nz],C.stone);
  for(const w of walls) {
    if(w.length<5 || [rear-2,rear-1,rear,rear+1,rear+2].includes(walls.indexOf(w))) continue;
    const {band,face,panel}=detail(s,w);
    const n=Math.max(1,Math.round(w.length/4.5)),pitch=w.length/n;
    band(w.length/2,w.length,roof-2.25,.34,.35,C.pale);
    band(w.length/2,w.length,roof-16.4,.28,.26,C.trim);
    for(let j=0;j<n;j++) {
      const u=pitch*(j+.5),y=roof-16;
      if (w===front && Math.abs(u-door)<3.6) continue;
      for(const [r,d,c] of [[1.36,.06,C.pale],[1.1,.1,C.dark],[.87,.12,C.warm]]) {
        face([[u-r,y,d],[u+r,y,d],[u+r,y+7,d],[u,y+9+r,d],[u-r,y+7,d]],c,c===C.warm?.28:0);
      }
      panel(u,.13,y,8.8,.15,C.slate);
      for(const dy of [2,5,7]) panel(u,1.8,y+dy,.12,.15,C.slate);
      if(j) {
        band(j*pitch,.65,roof-22,18,.42,C.stone);
        band(j*pitch,.84,roof-5,.32,.49,C.trim);
      }
    }
  }
}

// The church's mapped bell tower sits in front of the nave on Visitation.
function tower(s,{front,walls,door},roof) {
  const {at,face}=detail(s,front);
  const [x,z]=front.point(door,-4.25);
  s.lathe(x,z,[[4.1,roof-.1],[4.1,roof],[4.45,roof+.2],[3.7,roof+.5],[3.7,roof+3.7],[4,roof+4],[.1,roof+20.7]],8,
    [C.pale,C.trim,C.snow,C.stone,C.trim,C.slate]);
  for(let j=0;j<8;j++) {
    const a=j*Math.PI/4, dx=Math.cos(a), dz=Math.sin(a);
    const bell=(u,y)=>[x+dx*3.46+dz*u,roof+y,z+dz*3.46-dx*u];
    s.face([bell(-.83,.7),bell(.83,.7),bell(.83,2.6),bell(0,3.6),bell(-.83,2.6)],[dx,0,dz],C.dark);
  }
  s.bar([x,roof+20,z],[x,roof+23,z],.12,C.gold);
  s.bar(at(door-1,roof+22,-4.25),at(door+1,roof+22,-4.25),.1,C.gold);
  for(const w of walls) {
    if(w.nx*front.nx+w.nz*front.nz<-.8) continue;
    const {band,panel,face}=detail(s,w), mid=w.length/2;
    for(const h of [5,15,24,28]) band(mid,w.length,roof-h,.42,.24,C.trim);
    for(const u of [mid-1.55,mid+1.55]) {
      panel(u,2,roof-13,5,.1,C.dark);
      face([[u-1,roof-8,.1],[u+1,roof-8,.1],[u,roof-6,.1]],C.dark);
      for(let k=0;k<8;k++) band(u,2,roof-13+k*.6,.16,.18,C.stone);
    }
    for(const u of [.5,w.length-.5]) {
      band(u,.84,roof-43.5,43.8,.58,C.pale);
      s.lathe(...w.point(u,.2),[[.69,roof+.3],[0,roof+4.3]],6,C.slate);
    }
  }
  for(let i=0;i<16;i++) {
    const petal=(j,r)=>[door+r*Math.cos(j*Math.PI/8),roof-32+r*Math.sin(j*Math.PI/8),.17];
    face([petal(i,0),petal(i,3),petal(i+1,3)],C.trim);
    face([petal(i+.5,.32),petal(i+.1,2.6),petal(i+.9,2.6)].map(([u,y])=>[u,y,.2]),i%2?C.warm:C.cool,.38);
  }
}

function school(s,{walls,front},roof) {
  for(const w of walls) {
    const L=w.length;
    if (L<3) continue;
    const {at,band,face,panel}=detail(s,w);
    band(L/2,L,roof-4.8,.36,.36,C.trim);
    band(L/2,L,roof-4.43,.14,.46,C.white);
    face([[0,roof-4.27,.29],[L,roof-4.27,.29],[L,roof,.02],[0,roof,.02]],C.slate);
    const n=Math.round(L/3.35);
    for(let j=0;j<n;j++) {
      const u=(j+.5)*L/n;
      band(u,1.73,roof-4.1,2.59,.48,C.pale);
      panel(u,1.33,roof-3.95,2.13,.51,j%3?C.pane:C.warm,j%3?0:.41);
      panel(u,.08,roof-3.95,2.13,.53,C.trim);
      face([[u-1.1,roof-1.5,.55],[u+1.1,roof-1.5,.55],[u,roof-.57,.55]],C.trim);
      for(const sign of [-1,1]) s.bar(at(u+sign*1.14,roof-1.46,.56),at(u,roof-.55,.56),.11,C.snow);
    }
    if (w===front) for(const side of [-1,1]) {
      const u=L/2+side*1.6;
      band(u,.42,roof-18.7,13.8,.4,C.trim);
      band(u,.68,roof-15.5,.35,.47,C.pale);
    }
  }
}

function draw(s,plan,plans,ground,block) {
  if(plan.paths) return house(s,plan,ground,block);

  const grade=ground(...plan.landing), roof=grade+plan.top;
  if(plan.site.style==='church') return church(s,plan,roof,grade);
  drawShell(s,plan,plans,ground,block);
  if(plan.site.style==='tower') tower(s,plan,roof);

  if(plan.site.style==='school') school(s,plan,roof);

}

export function addPanetBlock(group,info,plans,ground,solids,material,ivySeason) {
  if(!plans.length) return;
  const bricks=masonry(material,ivySeason);
  group.addEventListener('removed',()=>bricks.dispose());
  return mountBlock(group,info,plans,ground,solids,bricks,draw,'Rue Panet');
}
