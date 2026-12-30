// Forecourts share the tile prop material. Only islands and sign bases block
// cars. The entire canopy is one overhead surface, never a building footprint.
import { Mesh, ShapeUtils, Vector2 } from 'three';
import data from './fuel.json' with { type:'json' };
import { Shape, C } from './shape.js';
import { spell } from './puffy.js';
import { PROP, UNIT } from './format.js';
import { outside } from './plain.js';
import { drape } from './elevation.js';

const palettes = {
  essoufflé:[0x25447f,0xe55158], chiale:[0xac3736,0xffbd36],
  'pétro canard':[0xc33648,0xff9558], 'ultra mare':[0x205299,0xffd850],
  'coule tard':[0xb73948,0x65c5b9], 'coûte gros':[0x294b82,0xd4524b],
};

// Draw our own letter strokes on the plane of the fascia. Use just two
// triangles per stroke segment even for the longest labels.
function word(shape,label,a,b,y,height) {
  const dx=b[0]-a[0], dz=b[1]-a[1], width=Math.hypot(dx,dz);
  const {letters,width:span}=spell(label);
  const unit=Math.min(height/1.75,width*.87/span);
  const normal=[dz/width,0,-dx/width];
  const point=(x,h)=>[(a[0]+b[0])/2-dx*x/width+.025*normal[0],y+h,(a[1]+b[1])/2-dz*x/width+.025*normal[2]];
  for (const letter of letters) for (const stroke of letter.strokes) {
    for (let i=0;i<stroke.length-(stroke.closed ? 0 : 1);i++) {
      const [x,z]=stroke[i], [u,v]=stroke[(i+1)%stroke.length];
      const r=.095/(Math.hypot(u-x,v-z)||1);
      const p=(s,t,side)=>point((letter.x+s-span/2+side*(z-v)*r)*unit,(t-.62+side*(u-x)*r)*unit);
      shape.face([p(x,z,1),p(x,z,-1),p(u,v,-1),p(u,v,1)],normal,C.bulb,.94);
    }
  }
}

function drawSite(shape,site,info,ground,obstacles) {
  const [paint,stripe]=palettes[site.label] ?? [0x286466,0xffb252];
  const roof=site.outline.map(([x,z])=>[x-info.x,z-info.z]);
  const top=Math.max(...site.outline.map(([x,z])=>ground(x,z)))+4.7;
  const triangles=ShapeUtils.triangulateShape(roof.map(p=>new Vector2(...p)),[]);
  shape.prism(roof,top,top+.12,stripe,null);
  shape.prism(roof,top+.12,top+1,paint,C.white,.01);
  for (const ids of triangles) shape.face(ids.map(i=>[roof[i][0],top,roof[i][1]]),[0,-1,0],C.stone);
  // Follow all terrain cuts under the slab, including on sloping lots.
  const verts=roof.flatMap(([x,z])=>[x*UNIT,0,z*UNIT,0]);
  const floor=drape(verts,triangles.flat(),info.x,info.z,ground);
  for (let i=0;i<floor.faces.length;i+=3) {
    const points=floor.faces.slice(i,i+3).map(id=>{
      const k=id*5;
      return [floor.data[k]/UNIT,floor.data[k+1]/UNIT+.025,floor.data[k+2]/UNIT];
    });
    shape.face(points,[0,1,0],C.stone);
  }
  const edges=roof.map((a,i)=>{
    const b=roof[(i+1)%roof.length];
    return {a,b,length:Math.hypot(b[0]-a[0],b[1]-a[1])};
  }).sort((a,b)=>b.length-a.length);
  for (const {a,b,length} of edges.slice(0,2)) {
    if (length<4) continue;
    const dir=outside(roof,(a[0]+b[0])/2+.1*(b[1]-a[1])/length,(a[1]+b[1])/2-.1*(b[0]-a[0])/length);
    word(shape,site.label,dir>0?a:b,dir>0?b:a,top+.52,.77);
  }

  const dx=Math.cos(site.angle), dz=Math.sin(site.angle);
  function frame(x,z) {
    const xy=(u,v)=>[x-info.x+u*dx-v*dz,z-info.z+u*dz+v*dx];
    const point=(u,h,v)=>{const [a,b]=xy(u,v);return [a,h,b];};
    function box(u,v,w,d,bottom,end,color,cap=color,solid=false) {
      const a=w/2,b=d/2;
      const ring=[xy(u-a,v-b),xy(u-a,v+b),xy(u+a,v+b),xy(u+a,v-b)];
      shape.prism(ring,bottom,end,color,cap);
      if (solid) obstacles.push(ring);
    }
    return {xy,point,box};
  }
  for (const [x,z] of site.islands) {
    const {point,box}=frame(x,z);
    const y=ground(x,z);
    box(0,0,3.2,1.18,y-.22,y+.16,C.slate,C.pale,true);
    box(-.9,0,.42,.46,y+.16,top,C.steel);
    box(-.9,0,.45,.49,y+.16,y+1.03,paint);
    box(-.9,0,.46,.5,y+1.03,y+1.18,stripe);
    box(.15,0,.97,.66,y+.16,y+1.06,paint);
    box(.15,0,1.08,.72,y+1.06,y+1.93,C.white);
    box(.15,0,1.14,.79,y+1.93,y+2.09,stripe);
    for (const side of [-1,1]) {
      const v=.37*side;
      const panel=(left,right,low,high,depth,color,glow)=>shape.face([
        point(left,y+low,depth),point(right,y+low,depth),point(right,y+high,depth),point(left,y+high,depth)],
      [-dz*side,0,dx*side],color,glow);
      panel(-.2,.49,1.24,1.77,v,C.pane,0);
      panel(-.11,.4,1.53,1.69,v*1.04,0x7edacb,.77);
      panel(.06,.26,1.31,1.39,v*1.04,C.gold,.8);
      const hose=[[.72,1.8],[1.03,1.52],[1.08,.55],[.87,.39],[.7,1.22]];
      for (let i=1;i<hose.length;i++) {
        const end=([u,h])=>point(u,y+h,v*.86);
        shape.bar(end(hose[i-1]),end(hose[i]),.033,C.pane);
      }
      shape.bar(point(.7,y+1.18,v*.86),point(.68,y+1.44,v*.86),.062,stripe);
      box(1.35,side*.39,.12,.12,y+.16,y+.87,C.gold);
      box(1.35,side*.39,.13,.13,y+.59,y+.69,C.pane);
      const lamp=.22, offset=side*.87;
      shape.face([point(lamp-.34,top-.025,offset-.21),point(lamp+.34,top-.025,offset-.21),
        point(lamp+.34,top-.025,offset+.21),point(lamp-.34,top-.025,offset+.21)],[0,-1,0],C.bulb,1);
    }
  }
  if (!site.sign) return;
  const [x,z]=site.sign, y=ground(x,z);
  const {box,xy,point}=frame(x,z);
  box(0,0,1.1,.64,y-.16,y+.28,C.stone,C.pale,true);
  box(0,0,.51,.41,y+.28,y+3.3,C.slate);
  box(0,0,2.45,.48,y+3.3,y+5.2,C.pane);
  box(0,0,2.56,.55,y+5.2,y+5.35,stripe);
  box(0,0,2.56,.55,y+5.35,y+6.25,paint);
  for (const side of [-1,1]) {
    word(shape,site.label,xy(side*1.25,side*.28),xy(-side*1.25,side*.28),y+5.8,.75);
    // Dashes only. A mapped sign supplies no evidence of current prices.
    for (const level of [3.75,4.25,4.75]) for (const u of [-.48,0,.48]) {
      shape.bar(point(u-.13,y+level,.26*side),point(u+.13,y+level,.26*side),.032,C.warm,.92);
    }
  }
}

export function createFuel() {
  const owners=new Map(), nearby=new Map();
  const insert=(map,key,site)=>{if (!map.has(key)) map.set(key,[]); map.get(key).push(site);};
  const key=(x,z)=>Math.floor(x/250)+','+Math.floor(z/250);
  for (const site of Object.values(data.sites)) {
    if (!site.roof) continue;
    const [x,z]=site.islands[0];
    insert(owners,key(x,z),site);
    for (const a of [-250,0,250]) for (const b of [-250,0,250]) insert(nearby,key(x+a,z+b),site);
  }
  return {
    reserve(tile,info) {
      const sites=nearby.get(key(info.x,info.z));
      if (!sites) return;
      tile.props=tile.props.filter(p=>{
        if (p.type>PROP.LIT_TREE && p.type!==PROP.CAR) return true;
        const x=info.x+p.x,z=info.z+p.z,margin=p.type===PROP.CAR?2.5:1.2;
        return !sites.some(s=>outside(s.outline,x,z)<margin || (s.sign && Math.hypot(s.sign[0]-x,s.sign[1]-z)<margin+1));
      });
    },
    add(group,info,tile,ground,material) {
      const sites=owners.get(key(info.x,info.z));
      if (!sites) return;
      const shape=new Shape(), obstacles=[];
      for (const site of sites) drawSite(shape,site,info,ground,obstacles);
      tile.ringSizes=Uint16Array.from([...tile.ringSizes,...obstacles.map(r=>r.length)]);
      tile.corners=Int16Array.from([...tile.corners,...obstacles.flat(2).map(n=>Math.round(n*UNIT))]);
      const geo=shape.build();
      const mesh=new Mesh(geo,material);
      mesh.name='fuel-forecourts'; mesh.receiveShadow=true; group.add(mesh);
      return geo;
    },
  };
}
