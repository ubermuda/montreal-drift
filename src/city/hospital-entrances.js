// Local coordinates on the measured CHUM landmark. The plaza door is
// projected from OSM node 12480831083. RC20 is an estimated bay within
// Pavilion D's Sanguinet frontage. See docs/hospital-entrances.md.
import * as THREE from 'three';
import { PROP } from './format.js';

import hospitalEntrances from './hospital-entrances.json' with { type:'json' };
export { hospitalEntrances };

// The tile's generic tree and lamp intersect the emergency bay. Filter
// before creating both instances and solids, clearing only this curb.
export function reserveHospitalAccess(site,tile,info) {
  if (!site || Math.abs(info.x-site.x)>125 || Math.abs(info.z-site.z)>125) return;
  const c=Math.cos(site.turn), s=Math.sin(site.turn);
  const door=hospitalEntrances.find(p=>p.id==='chum-1001-sanguinet');
  function within(x,z,half) {
    const dx=info.x+x-site.x, dz=info.z+z-site.z;
    const depth=door.localZ-(dx*s+dz*c);
    return depth>=-1.6 && depth<=8 && Math.abs(dx*c-dz*s-door.localX)<half;
  }
  tile.props=tile.props.filter(p=>{
    if (p.type===PROP.CAR) return !within(p.x,p.z,8);
    if (p.type<=PROP.LIT_TREE || p.type===PROP.LAMP) return !within(p.x,p.z,6.5);
    return true;
  });
  return (x,z)=>within(x,z,4);
}

function lettering() {
  const canvas = document.createElement('canvas');
  canvas.width=1024; canvas.height=768;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff'; c.fillRect(0,0,1024,768);
  const labels = ['HÔPITAL DU GIVRE', 'URGENCE', '1000   ENTRÉE   ↑', '1001    •    24 h', 'H', 'URG.'];
  labels.forEach((text,i)=>{
    const y=i*120;
    c.fillStyle=i%2 ? '#ba2043' : '#214688';
    c.fillRect(0,y,1024,120);
    c.fillStyle='#fffbe9'; c.textAlign='center'; c.textBaseline='middle';
    c.font='900 91px sans-serif';
    c.save(); c.translate(512,y+64);
    if (i>=4) c.scale(4,1);
    c.fillText(text,0,0,i>=4 ? 220 : 964); c.restore();
  });
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// One draw for both entrances and the drive-through plaza sign. Everything
// below head height hugs the existing collision wall. No freestanding posts.
export function entranceGeometry(site, ground) {
  const positions=[], colors=[], uv=[];
  const c=Math.cos(site.turn), s=Math.sin(site.turn);
  const base=ground(site.x,site.z);
  const height=(x,z)=>ground(site.x+c*x+s*z,site.z-s*x+c*z)-base;
  const steel=0x35304f, trim=0x8886a7, snow=0xcac7ec, light=0xffdeb1;
  const box=new THREE.BoxGeometry();
  const {position,normal,uv:coords}=box.attributes;
  const ink=new THREE.Color();

  function frame(x,z,facing,slope=0) {
    const y=height(x,z);
    return (u,h,v,w,t,d,color,label=-1,turn=0)=>{
      const a=Math.cos(turn), b=Math.sin(turn);
      for (const i of box.index.array) {
        const dx=w*position.getX(i), dz=d*position.getZ(i);
        const along=facing*(u+a*dx+b*dz), out=facing*(v+a*dz-b*dx);
        const foot=height(x+along,z+along*slope+out);
        const top=position.getY(i)>0;
        positions.push(x+along, !top && h===0 ? foot-.035 : y+h+(top?t:0), z+along*slope+out);
        const text=label>=0 && normal.getZ(i)>0;
        ink.setHex(text ? 0xffffff : color).multiplyScalar(text ? 1 : .86+.14*normal.getY(i));
        colors.push(ink.r,ink.g,ink.b);
        if (text) uv.push(.01+.98*coords.getX(i),1-(label*120+116-112*coords.getY(i))/768);
        else uv.push(.5,.03);
      }
    };
  }
  for (const {localX:x,localZ:z,facing,slope} of hospitalEntrances) {
    const panel=frame(x,z,facing,slope);
    const emergency=facing<0, accent=emergency ? 0xcf3050 : 0x447ac1;
    // Warm glazed sliding doors, transom and contrasting safety bands.
    panel(0,0,.01,10,4.7,.12,steel);
    for (const i of [-2,-1,0,1,2]) {
      panel(i*1.88,.12,.09,1.78,3.13,.05,Math.abs(i)===2 ? 0x807fa2 : light);
      panel(i*1.88,3.36,.09,1.78,.99,.05,0xf7b885);
    }
    panel(0,0,.13,.085,3.3,.04,steel);
    for (const side of [-1,1]) {
      panel(side*.19,.61,.16,.05,.42,.05,steel);
      panel(side*3.76,.18,.125,1.66,.23,.025,trim);
    }
    panel(0,1.15,.14,9.38,.15,.035,accent);
    panel(0,1.4,.14,9.38,.055,.035,snow);
    for (const side of [-1,1]) {
      panel(side*4.95,0,.09,.39,4.7,.28,trim);
      panel(side*4.95,.15,.245,.13,4.22,.04,light);
    }
    // Cantilever, recessed lamps, snow cap and projecting two-sided blade.
    panel(0,4.5,1.26,12.5,.36,2.85,steel);
    panel(0,4.86,1.26,12.54,.12,2.87,snow);
    for (const i of [-4,-2,0,2,4]) panel(i,4.45,1.65,1.35,.07,.32,light);
    panel(0,3.48,2.6,11.9,1.3,.27,accent,emergency ? 1 : 0);
    panel(0,2.58,.19,5.9,.67,.12,accent,emergency ? 3 : 2);
    for (const side of [-1,1]) {
      panel(side*5.91,3.48,1.29,2.56,1.3,.16,accent,emergency ? 5 : 4,side*Math.PI/2);
    }
  }
  // Existing overhead connector between the tower and copper auditorium.
  // Face the actual Saint-Denis driveway, leaving over 5 m clear below.
  frame(53,41.2,1)(0,6.5,0,9.6,1.6,.3,steel,2);
  box.dispose();
  const geo=new THREE.BufferGeometry();
  for (const [key,values,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]]) {
    geo.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
  }
  return geo;
}

export function addHospitalEntrances(parent,site,ground) {
  const material=new THREE.MeshBasicMaterial({map:lettering(),vertexColors:true,toneMapped:false});
  const mesh=new THREE.Mesh(entranceGeometry(site,ground),material);
  mesh.name='chum-entrances';
  parent.add(mesh);
}
