// Local metres from Sainte-Catherine. The documented gates are modelled
// open for access. Widths, soffit heights and centrelines are estimates.
import { along } from './panet-grade.js';
import { UNIT } from './format.js';

export const panetPortals = [
  {t:83.91,front:-8.85,rear:-22.15,width:3.2,height:3.5},
  {t:50.77,front:-8.93,rear:-22.25,width:3.2,height:3.5},
];
const gates = new Map([['wpdza4',0],['1ha4v1g',1],['7dc5ak',1]]);
export const portalFor = site => panetPortals[gates.get(site.id.split(':')[2])];

function clip(ring,t,sign) {
  const out=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i], b=ring[(i+1)%ring.length];
    const u=(along(...a)-t)*sign, v=(along(...b)-t)*sign;
    if(u>=0) out.push(a);
    if((u>=0)!==(v>=0)) out.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)));
  }
  return out;
}

// Cut only below the lintel. Reuse these same two solids for the mesh
// and for car contact, leaving the source tile and its index untouched.
export function lowerRings({site,ring}) {
  const p=portalFor(site);
  return p ? [-1,1].map(sign=>clip(ring,p.t+sign*p.width/2,sign)).filter(r=>r.length>=3) : [ring];
}

export function panetCollision(tile,info,plans) {
  const cuts = new Map(plans.filter(p=>portalFor(p.site)).map(p=>[p.ringIndex,p]));
  if(!cuts.size) return tile;
  const ringSizes=[], corners=[];
  let offset=0;
  tile.ringSizes.forEach((n,i)=>{
    if(cuts.has(i)){
      for(const ring of lowerRings(cuts.get(i))){
        ringSizes.push(ring.length);
        for(const [x,z] of ring) corners.push((x-info.x)*UNIT,(z-info.z)*UNIT);
      }
    } else {
      ringSizes.push(n);
      for(let j=0;j<2*n;j++) corners.push(tile.corners[offset+j]);
    }
    offset+=2*n;
  });
  return {...tile,ringSizes,corners};
}
