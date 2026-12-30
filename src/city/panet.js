import { Mesh, ShapeUtils, Vector2 } from 'three';
import { Shape, C } from './shape.js';
import { drape } from './elevation.js';
import { PROP, UNIT } from './format.js';
import { addCourt, driveway } from './panet-court.js';
import { fixtures, beds, joins, secondaryJoins } from './panet-layout.js';
import { along, across, position, c, s, nearPanet } from './panet-grade.js';

const owns = (i,x,z) => x>=i.x-125 && x<i.x+125 && z>i.z-125 && z<=i.z+125;
const types = {tree:PROP.BARE_TREE,street_lamp:PROP.LAMP,fire_hydrant:PROP.HYDRANT};
const entrances = [...joins,...secondaryJoins].map(([,x,z,width])=>[along(x,z),across(x,z),width]);
const openings = (t,d) => driveway(t,d) || t<10 || t>217 || (d>0 && (Math.abs(t-109)<6 || Math.abs(t-160)<4)) ||
  (d<0 && Math.abs(t-116)<1.8) || entrances.some(([a,b,w])=>b*d>0 && Math.abs(t-a)<w/2+.3);

export function reservePanet(tile,info) {
  if (!nearPanet(info.x,info.z,178)) return;
  const clear = (x,z) => {
    const t=along(info.x+x,info.z+z), d=across(info.x+x,info.z+z);
    return t>3 && t<225 && Math.abs(d)<8 && (openings(t,d) || (t<45 && d>0));
  };
  tile.props=tile.props.filter(p=>{
    const x=info.x+p.x,z=info.z+p.z,t=along(x,z),d=across(x,z);
    if (t<4 || t>224 || Math.abs(d)>18) return true;
    if (p.type===PROP.CAR && Math.abs(d)<7) return false;
    if (p.type===PROP.HYDRANT && Math.abs(d)<7) return false;
    if (p.type===PROP.LAMP && ((t<45 && d>0) || (Math.abs(d)<8 && openings(t,d)))) return false;
    if (p.type<=PROP.LIT_TREE && fixtures.some(([,k,a,b])=>k==='tree' && Math.hypot(t-a,d-b)<1)) return true;
    return !(p.type<=PROP.LIT_TREE && Math.abs(d)<7 && openings(t,d));
  });
  for (const [,kind,t,d] of fixtures) {
    const type=types[kind], [x,z]=position(t,d);
    if (type===undefined || !owns(info,x,z)) continue;
    if (tile.props.some(p=>(type===PROP.BARE_TREE?p.type<=PROP.LIT_TREE:p.type===type) && Math.hypot(info.x+p.x-x,info.z+p.z-z)<1.25)) continue;
    tile.props.push({type,x:x-info.x,z:z-info.z,turn:-Math.atan2(s,c)-Math.sign(d)*Math.PI/2,variant:0,scale:type===PROP.BARE_TREE ? .88 : 1});
  }
  return clear;
}

function furniture(shape,kind) {
  if (kind==='bench') {
    shape.box(-.82,.82,-.06,.45,-.29,.29,C.dark,C.slate,.035);
    return [1.64,.58];
  }
  if (kind.startsWith('stands')) {
    const n=Number(kind.at(-1))/2;
    for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*.88;
      for(const u of [x-.3,x+.3]) shape.bar([u,-.05,0],[u,.84,0],.035,C.steel);
      shape.bar([x-.3,.84,0],[x+.3,.84,0],.035,C.tin);
    }
    return [n*.88-.2,.15];
  }
  if (kind==='charging_station') {
    shape.box(-.18,.18,-.05,1.54,-.14,.14,C.copper,C.white);
    shape.box(-.14,.14,1,1.38,-.16,.16,C.pane,C.steel);
    shape.bar([.19,1.18,0],[.45,.31,0],.032,C.dark);
    shape.bar([.45,.31,0],[.17,.62,0],.032,C.dark);
    return [.55,.34];
  }
  if (kind==='drinking_water') {
    shape.lathe(0,0,[[.19,-.04],[.15,.78],[.28,.89],[.22,.93],[0,.82]],10,C.steel);
    shape.bar([0,.73,.18],[0,1.24,.18],.05,C.copper);
    return [.49,.49];
  }
  if (kind==='stop'||kind==='bus_stop') {
    shape.bar([0,-.04,0],[0,2.65,0],.044,C.steel);
    if (kind==='stop') {
      for (const r of [.41,.42,.38]) shape.face(Array.from({length:8},(_,i)=>{
        const a=(i+.5)*Math.PI/4;
        return [r===.41 ? -.055 : r===.42 ? .06 : .07,2.43+r*Math.cos(a),r*Math.sin(a)];
      }),[r===.41?-1:1,0,0],r===.41?C.steel:r===.42?C.white:0xb53648);
    } else shape.box(-.22,.22,1.88,2.64,-.06,.06,C.blue,C.white);
    return [.17,.17];
  }
  shape.lathe(0,0,[[.27,-.03],[.3,.78],[.32,.86],[.17,.86],[.14,.72],[0,.72]],8,
    [C.slate,kind==='recycling'?C.copper:C.dark,C.steel,C.dark,C.pane]);
  return [.58,.58];
}

export function addPanet(group,info,tile,ground,material) {
  if (!nearPanet(info.x,info.z,178)) return;
  const shape=new Shape(), corners=[];
  const local=(t,d)=>{
    const [x,z]=position(t,d);
    return [x-info.x,z-info.z];
  };
  function patch(points,colour,lift=.025) {
    if (!owns(info,...position(...points[0]))) return;
    const ring=points.map(p=>local(...p));
    const faces=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[]).flat();
    const mesh=drape(ring.flatMap(([x,z])=>[x*UNIT,0,z*UNIT,0]),faces,info.x,info.z,ground);
    for(let i=0;i<mesh.faces.length;i+=3) shape.face(mesh.faces.slice(i,i+3).map(j=>{
      const k=5*j;
      return [mesh.data[k]/UNIT,mesh.data[k+1]/UNIT+lift,mesh.data[k+2]/UNIT];
    }),[0,1,0],colour);
  }
  const rect=(a,b,u,v,col,h)=>patch([[a,u],[a,v],[b,v],[b,u]],col,h);
  addCourt(shape,info,local,ground,corners,rect,patch);
  // Keep the existing sidewalks. Add the park apron and the mapped diagonal
  // path opposite Sainte-Rose. The unmarked Sainte-Catherine crossings stay bare.
  rect(5.65,44.2,3.65,18.55,C.stone);
  patch([[115,-4],[116.65,-4],[116.65,-7.3],[120.6,-14.4],[119.2,-14.9],[115,-7.7]],C.pale);
  for (const [,ring] of beds) patch(ring,C.rubble,.05);
  for (const [t,d,width] of entrances) {
    const w=width/2;
    if (d>10) { // Angle around the tree at the Sainte-Catherine shop.
      patch([[t,d-w],[t,d+w],[6.6,d+w+2.9],[6.6,d-w+2.9]],C.pale,.045);
    } else if (d< -10) rect(6.6,t,d-w,d+w,C.pale,.045);
    else rect(t-w,t+w,Math.sign(d)*Math.min(4.97,Math.abs(d)-.55),d,C.pale,.04);
  }
  for (const side of [-1,1]) {
    for(let t=10;t<219;t+=2) {
      const d=side*3.96;
      if(!openings(t+1,d)) rect(t,t+1.98,d,d+side*.16,C.white,.04);
      if(!driveway(t,d) && !(side>0 && (Math.abs(t-109)<6 || Math.abs(t-160)<4)))
        rect(t,t+.038,side*4.2,side*5.6,C.slate,.034);
    }
    for (const t of [8.3,221.15]) rect(t-.75,t+.75,side*3.7,side*4.18,C.gold,.045);
    for (const t of [104.1,113.45]) if (side>0) rect(t-.34,t+.34,4,5.8,C.gold,.046);
    const d=side<0?-5.3:4.7;
    for (const edge of [d-1,d+1]) for(const t of [226,242]) rect(t,t+12,edge,edge+.17,C.white,.04);
  }
  for(let t=105;t<113;t+=1.05) rect(t,t+.53,4.13,5.85,C.white,.04);
  for(const t of [220.1,222.1]) rect(t,t+.17,-4.4,4,C.white,.04);
  rect(9,9.33,-2.7,2.3,C.white,.04);
  for (const [,kind,t,d] of fixtures) {
    const offset=kind==='stop'?-4.56:d;
    if (types[kind]!==undefined || !owns(info,...position(t,offset))) continue;
    const start=shape.p.length,[w,h]=furniture(shape,kind);
    const [x,z]=local(t,offset),y=ground(x+info.x,z+info.z);
    for(let i=start;i<shape.p.length;i+=3) {
      const a=shape.p[i],b=shape.p[i+2];
      shape.p[i]=x+a*c-b*s; shape.p[i+1]+=y; shape.p[i+2]=z+a*s+b*c;
    }
    for (const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]]) corners.push(...local(t+u*w/2,offset+v*h/2).map(a=>Math.round(a*UNIT)));
  }
  if (!shape.p.length) return;
  tile.ringSizes=Uint16Array.from([...tile.ringSizes,...Array(corners.length/8).fill(4)]);
  tile.corners=Int16Array.from([...tile.corners,...corners]);
  const geometry=shape.build(),mesh=new Mesh(geometry,material);
  mesh.receiveShadow=true; mesh.name='panet-street'; group.add(mesh);
  return geometry;
}
