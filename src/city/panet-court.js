// The two private passages have different gates. Only the salmon row's court
// was identified. See docs/panet/court.md for the survey and estimates.
import { C } from './shape.js';
import { PROP, UNIT } from './format.js';
import { c, s, position } from './panet-grade.js';
import { panetPortals } from './panet-portals.js';

const [salmon] = panetPortals;
const iron = 0x241f32;
const asphalt = 0x57536a;
const ownsCourt = info => info.file === '5_8.tile';
export const gateDepth = portal => portal.front - .62;
export const driveway = (t,d) => d<0 && panetPortals.some(p=>Math.abs(t-p.t)<p.width/2+1);

// Add parked props before the normal density filter and collision pass.
export function populateCourt(tile,info) {
  if (!ownsCourt(info)) return;
  function place(type,t,d,turn,variant,scale) {
    const [x,z]=position(t,d);
    if (tile.props.some(p=>Math.hypot(info.x+p.x-x,info.z+p.z-z)<1.5)) return;
    tile.props.push({type,x:x-info.x,z:z-info.z,turn,variant,scale});
  }
  for(const i of [1,5,7]) place(PROP.CAR,74.1+2.8*i,-32.65,Math.atan2(c,s)+(i===5?Math.PI:0),i*29,1);
  for(const [t,d] of [[70.6,-26],[71.2,-34],[75.8,-36.4],[80.5,-37.2],[89,-36.5],[96.6,-35],[97,-26]]) {
    place(PROP.BARE_TREE,t,d,0,0,1.32+.18*Math.cos(t));
  }
}

function gate(shape,portal,local,ground,corners) {
  const {t,width}=portal, round=portal===salmon;
  const d=gateDepth(portal), w=width/2-.04;
  const base=ground(...position(t,d));
  const point=(u,y,v=0)=>{
    const [x,z]=local(t+u,d+v);
    return [x,base+y,z];
  };
  const rod=(u,y,a,b,r=.018,v=0,colour=iron)=>shape.bar(point(u,y,v),point(a,b,v),r,colour);
  const panel=(u,y,l,h,v,col)=>shape.face(
    [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>point(u+a*l/2,y+b*h/2,v)),[-s,0,c],col);
  for(const side of [-1,1]) {
    // The circle is split at the meeting stiles. On the other gate the
    // top bars meet in a point and the notices sit on separate leaves.
    const top=u=>round ? 1.91+Math.sqrt(Math.max(0,1.02**2-u*u)) : 2.91-.54*u;
    for(let i=0;i<=11;i++) {
      const u=.035+(w-.035)*i/11;
      rod(side*u,.10,side*u,top(u),(i===0 || i===11) ? .034 : .016);
    }
    for(const y of [.19,1.08,1.89]) rod(side*.03,y,side*w,y,.026);
    // Hinge straps and the latch on the inside edges of the two leaves.
    for(const y of [.31,1.76]) rod(side*w,y,side*(w-.18),y,.042,.024,C.slate);
    panel(side*.065,1.08,.13,.18,.046,C.slate);
    if(round) {
      for(let i=0;i<18;i++) {
        const a=i*Math.PI/18,b=(i+1)*Math.PI/18;
        rod(side*1.02*Math.sin(a),1.91+1.02*Math.cos(a),side*1.02*Math.sin(b),1.91+1.02*Math.cos(b),.032,.025);
      }
    } else {
      rod(side*.03,top(.03),side*w,top(w),.036);
      panel(side*.94,1.27,.42,.28,.045,C.white);
      panel(side*.94,1.27,.37,.22,.05,C.rust);
      for(const y of [1.23,1.31]) panel(side*.94,y,.28,.024,.056,C.white);
    }
  }
  if(round) {
    panel(-1.15,1.37,.54,.66,.05,C.white);
    const red=0xb04053;
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7,b=(i+1)*Math.PI/7;
      rod(-1.15+.19*Math.sin(a),1.43+.19*Math.cos(a),-1.15+.19*Math.sin(b),1.43+.19*Math.cos(b),.016,.075,red);
    }
    for(const [a,b,x,y] of [[-1.20,1.32,-1.20,1.54],[-1.20,1.54,-1.09,1.54],[-1.09,1.54,-1.09,1.43],[-1.09,1.43,-1.20,1.43]])
      rod(a,b,x,y,.016,.074);
    rod(-1.29,1.57,-1.01,1.29,.018,.10,red);
  }
  for(const [u,v] of [[-w,-.06],[-w,.06],[w,.06],[w,-.06]])
    corners.push(...local(t+u,d+v).map(a=>Math.round(a*UNIT)));
}

export function addCourt(shape,info,local,ground,corners,rect,patch) {
  if (!ownsCourt(info)) return;
  for(const p of panetPortals) {
    const {t,front,rear,width}=p,w=width/2;
    rect(t-w,t+w,rear,front,0x383347,.028);
    rect(t-w,t+w,front,-5.65,asphalt,.032);
    patch([[t-w,-5.65],[t+w,-5.65],[t+w+.45,-3.55],[t-w-.45,-3.55]],C.pale,.034);
    gate(shape,p,local,ground,corners);
  }
  for(const side of [-1,1]) {
    rect(salmon.t+side*1.60,salmon.t+side*4.32,-8.78,-5.68,0x788080,.03);
  }
  // Staggered paving on the approach by Parc de l'Espoir.
  for(let i=0;i<16;i++) {
    const a=42+i*.46;
    patch([[a,-3.86],[a+.21,-3.86],[a+.45,-4.7],[a+.21,-5.65],[a,-5.65],[a+.24,-4.7]],C.stone,.042);
  }
  // A single turning aisle in front of the estimated spaces. The rear
  // boundary is screened by the trees visible in the aerial view.
  rect(71.8,96,salmon.rear,-35.6,asphalt,.028);
  for(const t of [71.8,95.83]) rect(t,t+.17,salmon.rear,-35.6,C.slate,.041);
  for(let i=0;i<=8;i++) {
    const t=72.7+2.8*i;
    rect(t-.04,t+.04,-35.25,-30.05,C.trim,.04);
  }
  rect(72.7,95.1,-35.25,-35.17,C.trim,.04);
}
