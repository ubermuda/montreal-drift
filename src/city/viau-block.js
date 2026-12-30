import { drawViau } from './viau-shells.js';
// MTL-80. Reuse the collision rings verbatim, once per owning tile.
import { Mesh } from 'three';
import { UNIT } from './format.js';
import { C, Shape, chance } from './shape.js';
import { findPlain, outside } from './plain.js';
import { signature, footprintKey } from './footprint-key.js';
import sites from './viau-sites.json' with { type:'json' };

export function blockIndex(sites,directions) {
  const byId = new Map(sites.map(s=>[s.id,s]));
  const files = new Set(sites.map(s=>s.id.split(':')[1]+'.tile'));
  return {byId,files,directions};
}
const directions = { rouen:[-.907,-.421], ontario:[.907,.421], viau:[.421,-.907], clement:[-.421,.907] };
const brick = [0x955761,0x964753,0xbaa098,0x77657f,0xabb0c3,0x615870];
const iron = 0x363047;

function wall(a,b) {
  const length = Math.hypot(b[0]-a[0],b[1]-a[1]);
  const nx = (a[1]-b[1])/length, nz = (b[0]-a[0])/length;
  const point = (u,d) => [a[0]+nz*u+nx*d,a[1]-nx*u+nz*d];
  return {length,nx,nz,point};
}

const viau = blockIndex(sites,directions);
export function viauPlans(info,tile) {
  return blockPlans(info,tile,viau).map(original=>{
    const {site,walls} = original;
    const front = walls[site.wall] ?? original.front;
    const door = front.length*(site.entry ?? .5);
    const reach = site.steps ? (site.style==='bo' ? 2.2 : .78) + .3*site.steps : 0;
    const plan = {...original,front,door,reach,landing:front.point(door,reach)};
    if (site.flight && site.flight!=='none') {
      const side = site.flight==='left' ? -1 : 1;
      plan.upper = front.point(door+side*(site.flight==='switch' ? .1 : 2.6),4.7);
    }
    if (site.garage) plan.garage = front.point(site.garage,0);
    if (site.secondWall!=null || site.second) {
      const wall = walls[site.secondWall] ?? front;
      const u = wall.length*(site.second ?? .5);
      plan.second = {wall,u,landing:wall.point(u,reach)};
    }
    return plan;
  });
}

export function blockPlans(info,tile,{byId,files,directions}) {
  const file = info.file.split('/').pop();
  if (!files.has(file)) return [];
  const plans = [];
  let i = 0;
  for (const [ringIndex,n] of tile.ringSizes.entries()) {
    const ring = Array.from({length:n},()=>[info.x+tile.corners[i++]/UNIT,info.z+tile.corners[i++]/UNIT]);
    const site = byId.get('fp:'+file.split('.')[0]+':'+footprintKey(signature(ring)));
    if (!site) continue;
    const {top} = findPlain(tile.verts,tile.index,info.x,info.z,[ring]);
    if (!top) continue;
    const [x,z] = directions[site.front];
    const walls = ring.map((a,j)=>wall(a,ring[(j+1)%n]));
    const front = walls.filter(w=>w.nx*x+w.nz*z>.84).sort((a,b)=>b.length-a.length)[0];
    if (!front || front.length<2) continue;
    const door = site.style==='plex' ? Math.max(site.minDoor || 0,front.length/6) : front.length/2;
    const reach = site.steps ? .78 + .3*site.steps : 0;
    plans.push({site,ringIndex,ring,top,walls,front,door,reach,landing:front.point(door,reach)});
  }
  return plans;
}

export function drawShell(s,plan,plans,ground,block) {
  const {site,ring,top,front,door,reach,landing} = plan;
  const {style,floors,steps} = site;
  const bo = style==='bo', plex = style==='plex', garage = style==='lane';
  const grade = ground(...landing);
  const base = grade + steps*.155, roof = grade+top;
  const low = Math.min(grade,...ring.map(p=>ground(...p)))-.45;
  const rise = (roof-base-.24)/floors;
  const colour = brick[site.finish];
  s.prism(ring,low,base+.14,C.rubble,null);
  s.prism(ring,base+.14,roof-.25,colour,null);
  s.prism(ring,roof-.25,roof,plex?C.trim:iron);
  // Keep the low service volumes within the actual roof, including on L-shaped lots.
  const [rx,rz] = front.point(front.length*.4,-4);
  if (!garage && !site.heritage && outside(ring,rx,rz)<-2) {
    s.box(rx-1.25,rx+1.25,roof,roof+.84,rz-1,rz+1,C.slate);
    s.box(rx+.62,rx+1.02,roof+.84,roof+1.26,rz-.51,rz+.04,C.tin);
  }
  for (const w of plan.walls) {
    const {length:L,point,nx,nz} = w;
    const main = w===front, facing = nx*front.nx+nz*front.nz;
    if (L<1.7 || (!main && plans.some(p=>p!==plan && outside(p.ring,...point(L/2,.25))<0))) continue;
    const street = facing>.85;
    const count = main && L>7 ? site.bays : Math.max(1,Math.round(L/(street?3.5:4.5)));
    const span = L/count;
    const at = (u,y,d)=>{const [x,z]=point(u,d);return [x,y,z]};
    const rect = (u,width,d0,d1)=>[point(u-width/2,d0),point(u+width/2,d0),point(u+width/2,d1),point(u-width/2,d1)];
    const slab = (u,width,y,h,d,c,t=C.snow)=>s.prism(rect(u,width,0,d),y,y+h,c,t);
    const panel = (u,width,y,h,d,c,g=0)=>s.face([at(u-width/2,y,d),at(u+width/2,y,d),at(u+width/2,y+h,d),at(u-width/2,y+h,d)],[nx,0,nz],c,g);
    if (street) {
      slab(L/2,L,roof-.32,.16,.22,plex?C.pale:C.slate);
      if (bo) {
        // Pale curved returns around the projecting end bays.
        for (const u of [span*2.5,L-span*1.5]) {
          const half = Math.min(2.4*span,u-.05,L-u-.05);
          const arc = Array.from({length:13},(_,i)=>point(u+half*(i/6-1),.16+.72*Math.sin(i*Math.PI/12)));
          s.prism(arc,roof-.54,roof+.28,C.white);
        }
      }
      if (plex) for(let j=.3;j<L;j+=.54) slab(j,.16,roof-.53,.2,.15,C.pale);
    }
    if (main && style!=='church') {
      const width = Math.min(L-.28,garage?3.1:plex?1.45:bo?3.4:1.98);
      if (style==='rouen' || style==='viau' || bo) panel(door,width+.18,base+.14,roof-base-.4,.024,bo?C.pale:C.slate);
      panel(door,width,base,2.38,.07,iron);
      if (!garage) for (const side of [-1,1]) {
        slab(door+side*(width/2+.04),.12,base,2.69,.21,plex?C.trim:C.steel,null);
        panel(door+side*(width/2+.28),.15,base+1.68,.34,.14,C.warm,.84);
      }
      if (garage) {
        for(let y=.08;y<2.3;y+=.32)panel(door,width-.12,base+y,.29,.09,C.tin);
        continue;
      }
      for(const side of [-1,1]) panel(door+side*width*.22,width*.39,base+.29,1.91,.10,C.warm,.34);
      for(const side of [-1,1]) {
        panel(door+side*width*.22,width*.39,base+.26,.36,.118,plex?C.wood:iron);
        panel(door+side*.13,.045,base+.8,.57,.125,C.trim);
      }
      panel(door,width-.12,base+2.42,.20,.11,C.warm,.63);
      slab(door,width+.36,base+2.68,.12,1.07,iron);
      const stepWidth = width+.24;
      for(let k=0;k<steps;k++){
        const edge=.78+(k+1)*.3;
        s.prism(rect(door,stepWidth,k?edge-.30:0,edge),low,base-k*.155,C.rubble);
      }
      if (steps) block(rect(door,stepWidth,0,reach));
      if (steps>=3 || style==='school') for(const side of [-1,1]){
        const u=door+side*stepWidth/2;
        const rail = [[.06,base],[.78,base],[reach,grade]];
        rail.forEach(([d,y],j)=>{
          s.bar(at(u,y,d),at(u,y+.86,d),.035,iron);
          if(j) s.bar(at(u,y+.86,d),at(u,rail[j-1][1]+.86,rail[j-1][0]),.035,iron);
        });
      }
    }
    if (garage || style==='church' || style==='tower') continue;
    if (street && style==='rouen' && main) {
      for(let k=1;k<floors;k++) slab(door,Math.min(L,3.35),base+k*rise,.16,.25,C.tin);
    }
    for(let j=0;j<count;j++){
      const u=span*(j+.5);
      const pale = bo && (j<5 || j===9 || j>=16);
      if(pale) panel(u,span,base+.16,roof-base-.43,.02,j===9?C.slate:C.white);
      if (street && !bo && !plex && span>2.1 && j>0 && Math.abs(u-span/2-door)>1.24) {
        slab(u-span/2,.23,base+.14,roof-base-.39,.16,style==='ontario'?C.pale:C.rubble);
      }
      const balcony = street && (plex?j===1:bo?j%3===1:style==='condos'?j%2===0:style==='ontario'?j===1:false);
      if (street && style==='condos' && j%2) panel(u,span*.84,base+.15,roof-base-.42,.03,C.stone);
      for(let k=0;k<floors;k++){
        if (style==='school' && k===floors-1) continue;
        if (style==='shop' && !k && !main) continue;
        if (!k && main && Math.abs(u-door)<(bo?2.9:1.85)) continue;
        const y=base+k*rise;
        const walk = balcony && k>0;
        const width=Math.min(span*.71,plex?1.27:street?2.42:1.55);
        const bottom=y+(walk?.09:.61), h=Math.min(2.25,rise-.45)-(bottom-y);
        const lit=chance(...point(u,0),k*13);
        panel(u,width+.18,bottom-.09,h+.18,.06,plex?C.trim:iron);
        panel(u,width,bottom,h,.09,lit>.72?C.warm:lit>.61?C.cool:C.pane,lit>.61?.38:0);
        panel(u,.075,bottom,h,.12,iron);
        if (street && lit>.46) panel(u,width-.04,bottom+h*.83,h*.17,.101,lit>.72?C.pale:C.steel);
        if (street) {
          panel(u,width,bottom+h*.73,.064,.13,iron);
          if (!walk) slab(u,width+.28,bottom-.17,.12,.21,C.pale);
        }
        if (walk) {
          const size=Math.min(span-.12,2.85);
          slab(u,size,y-.1,.15,1.1,C.stone);
          panel(u,size,y+.13,.71,1.09,C.slate);
          s.bar(at(u-size/2,y+.9,1.13),at(u+size/2,y+.9,1.13),.043,iron);
          for (const side of [-1,1]) {
            const end = u+side*size*.49;
            s.bar(at(end,y+.9,.05),at(end,y+.9,1.13),.04,iron);
            s.bar(at(end,y+.03,.54),at(end,y+.9,.54),.026,iron);
          }
          for(const offset of [-.48,0,.48]) panel(u+offset*size,.055,y+.04,.89,1.12,iron);
        }
      }
    }
  }
}

export function addViauBlock(group,info,plans,ground,solids,material) {
  return mountBlock(group,info,plans,ground,solids,material,drawViau,'MTL-80 · Viau');
}

export function mountBlock(group,info,plans,ground,solids,material,draw,name) {
  if (!plans.length) return;
  const s = new Shape(), corners = [], ringSizes = [];
  const block = ring=>{
    ringSizes.push(ring.length);
    for (const [x,z] of ring.reverse()) corners.push((x-info.x)*UNIT,(z-info.z)*UNIT);
  };
  for (const plan of plans) draw(s,plan,plans,ground,block);
  const mesh = new Mesh(s.build(),material);
  mesh.name = name;
  mesh.position.set(-info.x,0,-info.z);
  group.add(mesh);
  const body = solids.addTile({corners,ringSizes,props:[],streets:[]},info.x,info.z);
  function dispose() {
    solids.removeTile(body);
    mesh.geometry.dispose();
    group.removeEventListener('removed',dispose);
  }
  group.addEventListener('removed',dispose);
  return mesh;
}
