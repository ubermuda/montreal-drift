import { C, chance } from './shape.js';
import { position } from './panet-grade.js';
import { lowerRings, portalFor } from './panet-portals.js';

const iron=0x302a40, cream=0xd8caba, red=0xbd453d, brick=0xa9574d, salmon=0xba7564, stone=0xa399a2;
const key=p=>p.site.id.split(':')[2];

// Units are metres from the left jamb of each frontage, looking from Panet.
// [street foot, upper end, projection, risers, sweep, landing depth].
const flights={
  wwcaqo:[[5.97,5.97,0,0]], asbkx0:[[5.92,5.92,0,0]],
  p04250:[[5.92,5.92,0,0]], '1qjdvc8':[[5.89,5.89,0,0]],
  bcb188:[[6.81,6.81,0,0]], '1hqteh0':[[3.33,3.33,0,0]], '9by00g':[[9.12,9.12,0,0]],
  '1fzj9th':[[2.15,2.15,.72,2,0,.34]],
  '7ls08':[[3.9,3.9,.66,2,0,.32]],
  '1wz8egs':[[3.73,3.73,.66,2,0,.32],[7.52,7.52,.66,2,0,.32]],
  '1li8xqg':[[7.7,7.7,.73,2,0,.35],[1,1,.73,2,0,.35]],
  '1e7iis8':[[5.9,5.9,1.75,4],[6.85,6.85,3.1,17,-.24]],
  '1qb1ouk':[[1.5,1.5,1.75,4],[.61,.61,3,17,.21]],
  '4uvl8s':[[2.72,2.72,.6,1,0,.32],[7.13,7.13,.6,1,0,.32]],
  'wpdza4':[[5.71,5.71,3.92,8,0,1.57],[22.81,22.81,3.92,8,0,1.57]],
  'sknjjl':[[.69,.69,4.38,18,0,1.07],[1.98,1.98,2,4]],
  '1p3jklh':[[5.72,5.72,3.52,18,0,.96],[4.49,4.49,1.75,4]],
  '1jj7gld':[[.66,.66,3.4,18,0,.91],[1.83,1.83,1.78,4]],
  'gxdsbx':[[3.92,1.48,3.54,18,.43],[1.25,1.25,1.64,3]],
  'awo9n8':[[4.3,6.1,3.66,18,-.55],[3.56,3.56,1.72,4]],
  '1957m40':[[1.65,1.65,1.8,4]],
  'hac95c':[[1.29,1.29,2.53,8]],
  '1rif4bl':[[2.52,1.85,3.55,18,1.03,1.05],[1.25,1.25,.86,1,0,.52]],
  '1ha4v1g':[[9.94,9.94,3.24,9]],
  '7dc5ak':[[1.18,1.18,3.25,9]],
  '1vco3bk':[[5.7,5.7,0,0]],
};
// Period terrace party lines and staggered recesses split the mapped fronts.
const segments={
  sknjjl:[87.73,10.05,85.2,10.06], '1jj7gld':[76.12,9.65,73.69,9.85],
  wpdza4:[69.56,-8.8,98.41,-8.8],
};
function line(t,d,b,e){
  const a=position(t,d), end=position(b,e);
  const length=Math.hypot(end[0]-a[0],end[1]-a[1]);
  const nx=(a[1]-end[1])/length,nz=(end[0]-a[0])/length;
  return {length,nx,nz,point:(u,r)=>[a[0]+nz*u+nx*r,a[1]-nx*u+nz*r]};
}

export function planHouse(p) {
  const id=key(p);
  if(!flights[id]) return p;
  const front=segments[id]?line(...segments[id]):p.front;
  const paths=flights[id].map(([foot,head,reach,count,bend=0,depth=.93])=>{
    const path=f=>[foot+(head-foot)*f*f*(3-2*f)+bend*Math.sin(Math.PI*f)**2,reach+(depth-reach)*f];
    return {foot,head,reach,count,depth,path,landing:front.point(foot,reach)};
  });
  const {foot:door,reach,landing}=paths[0];
  return {...p,front,door,reach,landing,paths};
}

// A material local to the two Panet meshes. Shape.facade supplies metre UVs.
// Staggered joints and differently coloured units fade out below pixel size.
export function masonry(material,ivySeason=[1,0]){
  const m=material.clone();
  m.onBeforeCompile=shader=>{
    material.onBeforeCompile(shader);
    shader.uniforms.ivySeason={value:ivySeason};
    shader.vertexShader=shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wall; varying vec4 course; uniform vec2 ivySeason;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncourse=wall; if(wall.z < -1.5) transformed -= wall.xyw*(ivySeason.x*(-wall.z-1.));');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 course; uniform vec2 ivySeason;')
      .replace('#include <color_fragment>',`#include <color_fragment>
      if(course.z < -1.5) {
        diffuseColor.rgb*=mix(vec3(1.),vec3(3.8,.43,.32),ivySeason.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.049,.039),.62*ivySeason.x);
      }
      if(course.z>=0.) {
        vec2 cell=course.xy/(course.z>.5?vec2(.54,.245):vec2(.245,.094));
        vec2 w=max(fwidth(cell),vec2(.001));
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 q=abs(fract(cell)-.5);
        float n=fract(52.982*fract(dot(floor(cell),vec2(.06711,.00584))+course.w*.121));
        vec2 joint=smoothstep(vec2(.473,.438)-w*.45,vec2(.473,.438)+w*.45,q);
        float fade=1.-smoothstep(.22,1.2,max(w.x,w.y));
        diffuseColor.rgb*=1.+(n-.5)*(course.z>.5?.32:.23)*fade;
        diffuseColor.rgb=mix(diffuseColor.rgb,course.z>.5?vec3(.095,.077,.105):vec3(.69,.5,.4),max(joint.x,joint.y)*fade*.48);
      }`);
  };
  m.customProgramCacheKey=()=> 'panet-courses';
  return m;
}

function tools(s,w,g){
  const {point,nx,nz,length:L}=w;
  const at=(u,y,d)=>{const [x,z]=point(u,d);return [x,g+y,z]};
  const face=(pts,c,glow=0)=>s.face(pts.map(p=>at(...p)),[nx,0,nz],c,glow);
  const panel=(u,y,b,h,c,d=.04,glow=0)=>face([[u-b/2,y,d],[u+b/2,y,d],[u+b/2,y+h,d],[u-b/2,y+h,d]],c,glow);
  const slab=(u,y,b,h,d,c,start=0)=>s.prism([point(u-b/2,start),point(u+b/2,start),point(u+b/2,d),point(u-b/2,d)],g+y,g+y+h,c);
  const bar=(a,b,c=iron,r=.027)=>s.bar(at(...a),at(...b),r,c);
  function rail(u,y,b,d,c=iron,gap=0){
    for(const sign of [-1,1]){
      const end=u+sign*b/2;
      bar([end,y,d],[end,y+.93,d],c);
      bar([end,y+.93,d],[end,y+.93,.06],c);
      bar([end,y+.93,d],[u+sign*gap/2,y+.93,d],c);
      for(let i=gap/2+.05;i<b/2;i+=.15) panel(u+sign*i,y,.032,.93,c,d);
    }
  }
  function balcony(u,y,b,d=1.06,c=iron,gap=0){
    slab(u,y-.15,b,.14,d,c);
    rail(u,y,b,d,c,gap);
  }
  function pane(u,y,b=1.12,h=1.78,c=cream,door=false){
    const v=chance(...point(u,0),y);
    panel(u,y-.07,b+.19,h+.14,c,.079);
    panel(u,y,b,h,iron,.095);
    panel(u,y+.06,b-.13,h-.12,v>.46?C.warm:C.pane,.111,v>.46?.38:0);
    panel(u,y+h*.76,b,.067,c,.125);
    if(door) panel(u,y,b,.56,c,.13);
    else {
      panel(u,y,.06,h,c,.132);
      slab(u,y-.14,b+.29,.11,.21,C.trim);
    }
  }
  const gate=(u,b,h)=>{
    panel(u,0,b,h,0x151120,.077);
    for(let i=-b/2;i<b/2;i+=.19)panel(u+i,0,.035,h-.2,iron,.12);
    slab(u,h,b+.33,.21,.16,C.stone);
  };
  return {at,face,panel,slab,bar,rail,balcony,pane,gate,L};
}


// Open treads follow the same swept centreline as the stringers, rails and
// collision. Ascending paths go from the sidewalk towards the building.
function flight(s,w,block,{path,count,depth,head},low,high,c,solid=false,width=.97){
  if(!count) return;
  const {point}=w;
  const pathPoint=(f,side)=>{
    const [u,d]=path(f);
    const [x,z]=path(f+.001);
    const k=side*width/2/Math.hypot(x-u,z-d);
    return point(u-k*(z-d),d+k*(x-u));
  };
  const at=(i,side,h=0)=>{
    const [x,z]=pathPoint(i/count,side);
    return [x,low+(high-low)*i/count+h,z];
  };
  for(let i=0;i<count;i++){
    const a=i/count,b=(i+1)/count;
    const ring=[pathPoint(b,-1),pathPoint(b,1),pathPoint(a,1),pathPoint(a,-1)];
    const y=low+(high-low)*b;
    s.prism(ring,solid?low-.25:y-.068,y,c);
    if(block && y-low<2.32) block(ring);
    for(const side of [-1,1]){
      if(!solid){
        const [x,y,z]=at(i,side),[u,v,q]=at(i+1,side);
        s.face([[x,y-.16,z],[u,v-.16,q],[u,v+.045,q],[x,y+.045,z]],[side*w.nz,0,-side*w.nx],c);
      }
      if(count>2){
        s.bar(at(i,side,.89),at(i+1,side,.89),.029,iron);
        const [x,y,z]=at(i,side);
        const dx=w.nz*.019,dz=-w.nx*.019;
        s.face([[x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+.89,z+dz],[x-dx,y+.89,z-dz]],[w.nx,0,w.nz],iron);
      }
    }
  }
  if(count>2)for(const side of [-1,1])s.bar(at(count,side),at(count,side,.89),.027,iron);
  if(block && high-low<2.32) block([point(head-width/2,0),point(head+width/2,0),point(head+width/2,depth),point(head-width/2,depth)]);
}

function crest(t,u,y,b,c){
  t.slab(u,y,b,.23,.19,c);
  t.slab(u,y+.22,b*.69,.22,.21,c);
  t.slab(u,y+.43,b*.45,.16,.24,c);
}
function roofBand(t,h,n,round=false){
  t.panel(t.L/2,h-2.72,t.L,2.71,C.slate,.115);
  t.slab(t.L/2,h-2.83,t.L,.17,.28,iron);
  for(let i=0;i<n;i++){
    const u=(i+.5)*t.L/n;
    t.slab(u,h-2.66,1.43,1.92,.32,cream);
    t.panel(u,h-2.57,1.09,1.72,C.pane,.34);
    t.panel(u,h-2.57,.05,1.72,iron,.36);
    const arch=Array.from({length:round?9:3},(_,k)=>{
      const a=k*Math.PI/(round?8:2);
      return [u+.87*Math.cos(a),h-.77+.67*Math.sin(a),.39];
    });
    t.face(arch,C.trim);
    for(let j=1;j<arch.length;j++)t.bar(arch[j-1],arch[j],C.snow,.058);
  }
}

function stoneHouse(t,p,h){
  const id=key(p), {L,slab,pane,balcony,panel}=t;
  const pale=['sknjjl','1p3jklh','1jj7gld'].includes(id);
  const edge=id==='1p3jklh'||id==='awo9n8';
  const start=id==='sknjjl'||id==='1jj7gld'||id==='1957m40';
  const width=id==='sknjjl'?5.31:id==='1p3jklh'?6.3:id==='1jj7gld'?5.35:L;
  const u=edge?width-1.35:1.35;
  const frame=pale?C.white:id==='gxdsbx'?iron:0x582d40;
  for(const y of [3.22,6.33,h-.52])slab(width/2,y,width,.17,.15,C.pale);
  for(let i=.25;i<width;i+=.42)slab(i,h-.37,.13,.17,.22,C.trim);
  const shiftBay=!!p.bay;
  for(const k of [0,1,2]){
    const y=[.62,3.37,6.48][k];
    const x=edge?[1.14,3.28]:[width-1.07,width-3.13];
    for(let j=0;j<2;j++){
      if(Math.abs(x[j]-u)<1.38)continue;
      const shift=shiftBay && j===0;
      // Glazing in the projecting bay is referenced to its own face.
      const view=shift?p.bay:t;
      view.pane(x[j],y+.23,1.23,1.99,frame);
      view.panel(x[j],y+2.31,1.63,.21,C.pale,.13);
    }
    if(k===1){
      for(const sign of [-1,1]) pane(u+sign*.53,y,.91,2.21,frame,true);
    } else pane(u+(k?0:edge?-.41:.41),y,.96,2.19,frame,true);
  }
  if(id!=='1957m40'){
    const mid=id==='awo9n8'?width:u;
    const b=id==='awo9n8'?4.9:2.49;
    const {head,depth}=p.paths[0];
    balcony(mid,3.37,b,depth,iron,b);
    for(const side of [-1,1]){
      const x=head+side*.485,end=mid+side*b/2;
      t.bar([x,4.26,depth],[end,4.30,depth]);
      for(let i=.13;i<Math.abs(x-end);i+=.15)panel(x+side*i,3.37,.033,.89,iron,depth);
    }
    balcony(mid,6.48,b,1.16,iron);
  }
  if(pale){
    const a=edge?.18:2.78,b=edge?width-2.23:width-.14;
    for(const y of [.14,.71])t.bar([a,y,2.67],[b,y,2.67]);
    for(let i=a;i<b;i+=.14)panel(i,-.06,.035,.86,iron,2.67);
  }
  if(!start && !edge)crest(t,L/2,h,2.45,C.stone);
}

function apartments(t,p,h,s,ground){
  const {panel,slab,pane,face,L}=t;
  // Two recessed stair stacks flanking the real through passage.
  const wells=[6.46,22.06];
  for(const sign of [-1,1]){
    const u=wells[sign===-1?0:1];
    const inset=tools(s,{...p.front,point:(a,r)=>p.front.point(a,r-.78)},ground(...p.landing));
    const y=1.42;
    const basement=u-sign*.76;
    for(let i=0;i<4;i++)slab(basement,-.57+i*.14,1.22,.1,.53+i*.3,C.rubble,.23+i*.3);
    slab(basement,-.67,1.22,.1,.23,C.rubble,-.81);
    for(const k of [-1,1]){
      const x=basement+k*.64;
      slab(x,-.71,.1,.79,1.55,C.stone,-.81);
      t.bar([x,.08,1.48],[x,.83,1.48]);
      t.bar([x,.83,1.48],[x,.29,-.48]);
    }
    // Recesses sit farther inward than the stair centres in the footprint.
    const jamb=u-sign*.74;
    inset.panel(jamb,.02,3.2,5.98,0x422e3b,.015);
    inset.pane(basement,-.56,.96,1.94,C.trim,true);
    for(const j of [-1,1]){
      inset.pane(jamb+j*.59,y,.97,2.25,C.white,true);
      inset.pane(jamb+j*.59,4.38,.97,2.25,C.white,true);
    }
    const head=u+sign*.75, foot=u-sign*.79;
    // Upper flight curves out over the well before turning back in.
    const path=f=>[foot+(head-foot)*(.5-.5*Math.cos(Math.PI*f)),1.57+1.46*Math.sin(Math.PI*f)];
    flight(s,p.front,null,{path,count:16},ground(...p.landing)+y,ground(...p.landing)+4.38,iron,false,.87);
    slab(u-sign*.29,y-.15,3.73,.145,1.57,C.stone,-.81);
    slab(u-sign*.29,4.23,3.73,.145,1.57,C.stone,-.81);
    for(const k of [y,4.38])t.rail(u,k,3.1,1.57,iron,2.4);
    for(const k of [y,4.38]){
      t.bar([head-sign*.435,k+.89,1.57],[foot+sign*.435,k+.89,1.57]);
    }
    for(const a of [head,foot])for(const side of [-1,1]){
      const x=a+side*.435;
      t.bar([x,y,1.57],[x,y+.89,1.57]);
      t.bar([x,4.38,1.57],[x,5.27,1.57]);
    }
    // Keep a rail above the lower flight at the top deck.
    t.bar([foot-.45,5.27,1.57],[foot+.45,5.27,1.57]);
    for(let j=0;j<4;j++)inset.pane(jamb+(j-1.5)*.75,7.32,.53,1.65,iron);
    slab(jamb,6.71,3.32,.27,.11,0xb39783,-.84);
    crest(t,jamb,h,3.82,salmon);
    face([[jamb-1,h-.48,.29],[jamb,h-1.12,.29],[jamb+1,h-.48,.29],[jamb,h+.16,.29]],0xc59882);
  }
  for(const u of [1.66,3.83,9.55,11.77,L-11.7,L-9.48,L-3.94,L-1.62]){
    const b=Math.abs(u-L/2)<3||u<2||u>L-2?1.74:.73;
    panel(u,.03,b,.75,C.pane);
    for(let k=0;k<3;k++){
      const y=1.19+k*3;
      pane(u,y,b,1.81,iron);
      panel(u,y+1.98,b+.19,.67,0xb79b88,.05);
    }
  }
  for(const y of [4.19,7.19])pane(14.35,y,1.92,1.86,iron);
  slab(14.35,3.5,3.72,.22,.19,0xc1a48e);
}

// August ivy at 1249–1257. Woody leaders remain in snow. Leaf clusters
// contract around their stems with the same weather signal as city trees.
function ivy(s,t,p,h,openings) {
  const {L,at,face}=t;
  const mirror=key(p)==='1qb1ouk';
  const seed=mirror?19:8;
  const x=u=>mirror?L-u:u;
  // Test entire face bounds in the same wall coordinates as pane(). A leaf
  // contracts toward its base, so clearing the full extent covers all seasons.
  const clear=pts=>{
    const left=Math.min(...pts.map(a=>a[0])),right=Math.max(...pts.map(a=>a[0]));
    const bottom=Math.min(...pts.map(a=>a[1])),top=Math.max(...pts.map(a=>a[1]));
    return left>0 && right<L && !openings.some(([l,r,b,t])=>left<=r && right>=l && bottom<=t && top>=b);
  };
  function cane(a,b,r){
    const edge=([u,y,d],k)=>[x(u+k*r),y,d];
    const pts=[edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)];
    if(!clear(pts))return false;
    face(pts,0x48313b);
    return true;
  }
  function leaves(u,y,d,i,j){
    const origin=at(x(u),y,d);
    const angle=chance(u,y,seed)*Math.PI*2;
    const palette=[0x547542,0x39543d,0x456a43,0x334839,0x728647,0x566739];
    // Fold six blades around each stem. The common base keeps the shrinking
    // leaves attached in snow without a second seasonal mesh or texture.
    for(let k=0;k<6;k++){
      const a=angle+1.047*k+.54*chance(i,j,k);
      const length=.12+.15*chance(u+k,seed,y), width=.048+.045*chance(k,y,u);
      const depth=.018+.071*chance(seed,k,i);
      const point=(f,b,r)=>[x(u+f*length*Math.cos(a)-b*width*Math.sin(a)),
        y+f*(length*Math.sin(a)-.056)+b*width*Math.cos(a),d+r*depth];
      const tip=point(1,.04,1),shrink=.55+.43*chance(u,k,y);
      const wings=[point(.43,-1,.08),point(.43,1,.67)];
      if(!clear([[x(u),y],tip,...wings])) continue;
      for(const side of [-1,1]){
        const colour=palette[(k+j+i+side)%palette.length];
        s.face([origin,at(...wings[side<0?0:1]),at(...tip)],[p.front.nx,0,p.front.nz],colour,0,
          ([a,b,c])=>[a-origin[0],b-origin[1],-1-shrink,c-origin[2]]);
      }
    }
  }
  for(const [j,root] of [.235,(1.29+L/2)/2,(L/2+x(p.paths[0].foot))/2,L-.31].entries()){
    let prev=[root,-.16,.046];
    const n=j===3?10:19;
    for(let i=1;i<=n;i++){
      const u=root+.18*(chance(seed,i,j)-.5)+.058*Math.sin(i*.83+j);
      const y=(i+.53*(chance(i,seed,j)-.5))*(h-.36)/19;
      const next=[u,y,.05+.026*chance(i,j,seed)];
      cane(prev,next,.047-i*.002);
      for(const sign of [-1,1]){
        if((i<3 && sign<0) || chance(i,sign*seed,j)<.12)continue;
        const a=Math.max(.1,Math.min(L-.13,u+sign*(.09+.19*chance(i,seed,j+sign))));
        if(a>5 && y<3.37)continue;
        const end=[a,y+.45*chance(i,j+sign,seed),next[2]+.045];
        if(cane(prev,end,.016))leaves(...end,i,j);
      }
      // Drag a few shoots across the brick spandrels between storeys.
      if(j<3 && (i===6 || i===12 || i===17)){
        const level=i===6?3.16:i===12?6.14:9.26;
        const dir=j===0?1:j===2?-1:mirror?1:-1;
        let node=next;
        const endCount=chance(i,j,seed)>.5?5:3;
        for(let k=1;k<=endCount;k++){
          const end=[u+dir*.27*k,level+.18*chance(i,k,seed),.082];
          if(!cane(node,end,.014))break;
          leaves(...end,i+k,j);
          node=end;
        }
      }
      leaves(...next,i,j);
      prev=next;
    }
  }
}

function decorate(t,p,h,s,ground){
  const id=key(p),{L,slab,pane,panel,gate,balcony,bar}=t;
  if(id==='bcb188'){
    for(let j=0;j<4;j++){
      const u=(j+.5)*L/4;
      panel(u,0,3,2.46,C.pale);
      for(let x=-1.5;x<=1.5;x+=.75)panel(u+x,0,.064,2.46,C.stone,.1);
      for(let y=.46;y<2.5;y+=.5)panel(u,y,3,.042,C.stone,.1);
    }
    return;
  }
  if(id==='1hqteh0'||id==='9by00g'){
    const park=id==='1hqteh0', n=park?2:5;
    panel(L/2,0,L,3.84,park?C.rubble:cream);
    for(let j=0;j<n;j++){
      const x=(j+.5)*L/n;
      pane(x,.14,L/n-.39,2.65,iron);
      slab(x,2.92,L/n-.2,.49,.58,iron);
      for(let k=0;k<(park?2:1);k++){
        const y=4.15+k*3.26;
        pane(x,y,1.97,1.79,park?iron:cream);
        slab(x,y+1.91,2.29,.18,.16,C.pale);
      }
    }
    crest(t,L/2,h,3.75,park?C.wood:cream);
    pane(p.door,.04,1.05,2.56,iron,true);
    if(!park){
      const side=tools(s,line(9.82,-5.24,25.37,-5.42),ground(...p.landing));
      side.panel(2.03,0,4,3.85,cream);
      side.pane(1.84,.26,2.89,2.53,iron);
      side.slab(1.84,2.91,3,.55,.54,iron);
      for(const u of [1.94,7.6,11.92])side.pane(u,4.14,1.68,1.71,cream);
      side.pane(14.43,.29,.94,2.42,cream,true);
    }
    return;
  }
  if(id==='wpdza4') return apartments(t,p,h,s,ground);
  if(['sknjjl','1p3jklh','1jj7gld','gxdsbx','awo9n8','1957m40'].includes(id))return stoneHouse(t,p,h);
  if(id==='1fzj9th'){
    pane(2.15,.34,1.1,2.44,iron,true);
    for(const u of [2.15,6])for(let k=0;k<3;k++){
      if(k || u>4)pane(u,.68+3.33*k,1.41,1.95,iron);
      t.face([[u-.87,2.81+3.33*k,.16],[u+.87,2.81+3.33*k,.16],[u+.87,2.99+3.33*k,.16],[u,3.15+3.33*k,.16],[u-.87,2.99+3.33*k,.16]],C.pale);
    }
    return;
  }
  if(['wwcaqo','asbkx0','p04250','1qjdvc8'].includes(id)){
    const u=L/2;
    panel(u,0,3.4,h-.25,cream);
    pane(u,.06,1.61,2.32,iron,true);
    for(let k=0;k<3;k++){
      const y=1.62+k*3.32;
      slab(u,y-.23,L,.23,.13,cream);
      pane(u,k?y:2.87,2.86,k?2.22:1.04,iron);
      for(const sign of [-1,1]){
        const x=u+sign*3.83;
        if(!k)pane(x,.29,3.08,.84,iron);
        pane(x,y,1.93,2.24,iron);
        for(const side of [-1,1]){
          panel(x+side*1.51,y-.25,.64,3.24,cream);
          panel(x+side*1.51,y+.23,.43,1.88,C.pane,.09);
        }
        slab(x,y+2.38,3.67,.32,.19,cream);
        t.rail(x,y,2.15,.24);
      }
    }
    return;
  }
  if(id==='7ls08'||id==='1wz8egs'||id==='1li8xqg'||id==='hac95c'){
    const pale=id==='1li8xqg', old=id==='hac95c';
    const n=pale?6:old?3:id==='7ls08'?2:4;
    roofBand(t,h,n,pale||old);
    if(pale)for(let y=.27;y<h-2.9;y+=1.55)panel(L/2,y,L,.25,cream);
    for(let j=0;j<n;j++){
      const u=(j+.5)*L/n;
      pane(u,4.16,1.14,1.9,iron);
      slab(u,6.13,1.59,.21,.22,C.trim);
      if(!p.paths.some(f=>Math.abs(f.foot-u)<1.19) && !(pale&&u>L-3.2) && !(id==='1wz8egs'&&Math.abs(u-5.59)<1.8))pane(u,.88,1.13,1.98,iron);
    }
    for(const f of p.paths)pane(f.foot,f.count*.17,1,2.36,iron,true);
    if(pale){
      gate(L-1.6,2.97,3.27);
      for(const y of [3.61,6.94]){
        panel(7.7,y,1.05,2.4,C.pane,.38);
        balcony(7.7,y,2.82,1.13,C.white);
        for(const side of [-1,1])bar([7.7+side*1.29,y,1.06],[7.7+side*1.29,y+2.88,1.06],C.white,.072);
      }
    }
    if(id==='1wz8egs'){
      panel(5.59,0,2.53,3,C.wood,.11);
      for(const side of [-1,1])bar([5.59,2,.13],[5.59+side*1.2,.05,.13],iron,.054);
      slab(5.59,3.05,5.28,.29,.23,C.pale);
    }
    return;
  }
  if(id==='4uvl8s'){
    for(const u of [1,4.18,5.75,8.63]){
      pane(u,.65,.82,1.93,iron);
      for(let j=-2;j<=2;j++)panel(u+j*.15,.65,.028,1.88,iron,.16);
    }
    for(const u of [2.72,7.13])pane(u,.17,1,2.39,C.wood,true);
    for(const u of [1.49,4.22])pane(u,4.17,1.04,1.81,iron);
    roofBand({...t,L:5.46},h,2);
    panel(7.57,3.8,4.13,h-4,iron,.05);
    balcony(7.57,3.75,4.13,.55);
    return;
  }
  if(id==='1e7iis8'||id==='1qb1ouk'){
    const openings=[];
    function opening(x,y,w,height,frame,door=false){
      pane(x,y,w,height,frame,door);
      // Include protruding sill (w + .29), surround and a safety margin.
      openings.push([x-w/2-.2,x+w/2+.2,door?0:y-.2,y+height+.15]);
    }
    const u=p.paths[0].foot;
    for(const y of [.68,3.37,6.49]){
      opening(u,y,1.23,2.26,C.wood,true);
      if(y>.7)balcony(u,y,2.75,1.16,C.stone,y<4?1.8:0);
      for(const x of [L/2,u>L/2?1.29:L-1.29])opening(x,y+.21,1.24,1.91,C.white);
    }
    ivy(s,t,p,h,openings);
    for(let i=0;i<9;i++)slab(u+(i-4)*.33,h-.04,.34,.17+.47*Math.sin(Math.PI*i/8),.22,brick);
    return;
  }
  if(id==='1rif4bl'){
    gate(5.89,2.62,3.36);
    for(const y of [.17,3.37,6.49]){
      pane(1.36,y,1.18,2.21,red,true);
      if(y>1){
        slab(1.36,y-.2,2.52,.2,1.05,red);
        t.rail(1.36,y,2.5,1.06,iron,y<4?1.93:0);
        pane(5.64,y+.29,1.17,1.83,iron);
      }
      pane(3.54,y+.29,1.17,1.83,iron);
    }
    slab(1.36,8.97,2.48,.21,1.13,red);
    return;
  }
  if(id==='1ha4v1g'||id==='7dc5ak'){
    const mirror=id==='7dc5ak',local=u=>mirror?L-u:u;
    const u=p.paths[0].head;
    pane(u,1.53,1.73,2.14,C.white,true);
    slab(u,1.39,2.01,.14,.97,C.stone);
    for(const k of [0,1,2]){
      for(const a of [3.08,6.48]){
        const x=local(a),y=1.52+k*2.93;
        if(!k)pane(x,.22,1.41,.84,iron);
        pane(x,y,1.52,2.05,iron,true);
        if(a>5)continue;
        const rim=[[-1.13,0],[-1.13,.66],[-.76,1.08],[.76,1.08],[1.13,.66],[1.13,0]];
        s.prism(rim.map(([v,d])=>p.front.point(x+v,d)),ground(...p.landing)+y-.13,ground(...p.landing)+y,iron);
        for(let j=1;j<rim.length;j++){
          const [v,d]=rim[j-1],[b,e]=rim[j];
          bar([x+v,y+.88,d],[x+b,y+.88,e]);
          for(let i=0;i<5;i++){
            const l=x+v+(b-v)*i/5,r=d+(e-d)*i/5;
            bar([l,y,r],[l,y+.88,r],iron,.016);
          }
        }
      }
    }
    panel(local(8.39),h-2.39,4.73,2.18,C.slate,.07);
    pane(local(8.88),h-2.1,1.35,1.6,iron);
    return;
  }
  // The 2022 panorama shows a green frontage behind a brick and iron arcade.
  panel(L/2,0,L,h-.29,0x599989,.06);
  for(const y of [.4,3.36,6.21]){
    pane(3.9,y,6.44,2.24,iron);
    for(let i=1;i<7;i++) panel(i+.87,y,.088,2.26,C.wood,.15);
    pane(9.43,y,2.46,2.24,iron);
    if(y>2)balcony(3.87,y,6.73,1.16);
  }
  slab(L/2,3.08,L,.39,2.18,iron);
  for(const u of [.34,5.07,8.34,L-.27]) slab(u,-.2,.38,3.28,2.13,brick,1.74);
}

export function house(s,p,ground,block){
  const id=key(p), {ring,front,paths,top:h}=p;
  const portal=portalFor(p.site), grade=ground(...p.landing);
  const grey=['sknjjl','1p3jklh','1jj7gld','gxdsbx','awo9n8','1957m40','1li8xqg'].includes(id);
  const hWall=id==='9by00g'?7.45:h;
  const colour=id==='1hqteh0'?0x703e42:id==='bcb188'?C.stone:grey?(id==='gxdsbx'?0x837e86:stone):id==='wpdza4'?salmon:id==='1rif4bl'?0x876354:id==='hac95c'?0x845447:brick;
  const base=Math.min(...ring.map(a=>ground(...a)),grade)-.82;
  if(portal){
    // Both halves of the northern soffit must meet at one world height.
    const y=ground(...position(portal.t,portal.front))+portal.height;
    for(const part of lowerRings(p))s.facade(part,base,y,colour,0,null);
    s.facade(ring,y,grade+hWall,colour,0);
    // Underside spans the opening without any hidden ground-level wall.
    for(const tri of [[0,1,2],[0,2,3]]){
      const corners=[[-1,0],[1,0],[1,1],[-1,1]];
      const a=id==='7dc5ak'?portal.t-1.6:id==='1ha4v1g'?portal.t:portal.t-1.6;
      const b=id==='7dc5ak'?portal.t:portal.t+1.6;
      s.face(tri.map(i=>{const [side,back]=corners[i];const [x,z]=position(side<0?a:b,back?portal.rear:portal.front);return [x,y,z]}),[0,-1,0],C.rubble);
    }
  }else s.facade(ring,base,grade+hWall,colour,grey?1:0);
  const t=tools(s,front,grade);
  if(id==='sknjjl'||id==='1jj7gld'||id==='1p3jklh'){
    const shift=id==='sknjjl'?.96:id==='1jj7gld'?.66:.63;
    p={...p,bay:tools(s,{...front,point:(u,r)=>front.point(u,r+shift)},grade)};
  }
  if(!portal)t.slab(front.length/2,hWall-.25,front.length,.22,.21,iron);
  decorate(t,p,hWall,s,ground);
  for(const f of paths){
    if(!f.count)continue;
    const colour=id==='1rif4bl'?red:f.count>8?iron:C.stone;
    const y=f.count>10?3.37:f.count===8&&id==='wpdza4'?1.42:f.count*.17;
    flight(s,front,block,f,ground(...f.landing)+.04,grade+y,colour,f.count<=8);
    if(id!=='wpdza4' && f.count<10)
      t.slab(f.head,y-.11,1.02,.11,f.depth,colour);
    if(f.count>2 && f.count<10 && id!=='wpdza4')for(const side of [-1,1]){
      const u=f.head+side*.485;
      t.bar([u,y+.89,f.depth],[u,y+.89,.06]);
      t.bar([u,y,.06],[u,y+.89,.06]);
    }
  }
  // Only the front is surveyed. Keep sparse rear windows off passage walls.
  for(const w of p.walls){
    if(w.length<4||w.nx*front.nx+w.nz*front.nz>-.86)continue;
    const back=tools(s,w,grade);
    for(let u=1.55;u<w.length-.85;u+=3.2)for(let k=0;k<(id==='bcb188'?0:3);k++){
      if(!k&&portal)continue;
      back.panel(u,.82+k*hWall/3,1.12,1.48,C.pane);
    }
  }
}
