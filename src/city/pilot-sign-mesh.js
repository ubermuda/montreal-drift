import * as THREE from 'three';
import { readSigns } from './pilot-signs.js';

// One atlas and one draw per occupied tile. Reserve a square for both sides
// of the octagon, a strip per distinct plate and a blank swatch for steel.
function atlas(names) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256 + names.length * 128;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const rect = (x,y,w,h) => [(x+2)/512, 1-(y+h-2)/canvas.height, (x+w-2)/512, 1-(y+2)/canvas.height];
  const cells = new Map();
  function octagon(cx, r, paint) {
    ctx.beginPath();
    for (let i=0; i<8; i++) {
      const a=(i+.5)*Math.PI/4;
      ctx.lineTo(cx+r*Math.cos(a),128+r*Math.sin(a));
    }
    ctx.closePath(); ctx.fillStyle=paint; ctx.fill();
  }
  octagon(128,134,'#fffafa'); octagon(128,126,'#ce1938'); octagon(384,134,'#85859a');
  ctx.font='900 70px sans-serif'; ctx.fillStyle='#ffffff'; ctx.fillText('ARRÊT',128,135,213);
  names.forEach((name,i) => {
    const y=256+i*128;
    ctx.fillStyle='#272434'; ctx.beginPath(); ctx.roundRect(4,y+4,504,120,15); ctx.fill();
    ctx.fillStyle='#fffef6'; ctx.beginPath(); ctx.roundRect(9,y+9,494,110,10); ctx.fill();
    ctx.fillStyle='#171523'; ctx.font='bold 84px sans-serif'; ctx.fillText(name,256,y+69,464);
    cells.set(name,rect(0,y,512,128));
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map, cells, front:rect(0,0,256,256), back:rect(256,0,256,256),
    steel:rect(355,100,58,56) };
}

export function drawSigns(group, info, ground, panels) {
  const names = [...new Set(panels.filter(s=>s.text).map(s=>s.street))];
  const {map,cells,front,back,steel} = atlas(names);
  const positions=[], uv=[];
  for (const stack of Object.values(Object.groupBy(panels,s=>s.pole))) {
    stack.sort((a,b) => Number(!!a.text)-Number(!!b.text) || a.order-b.order);
    const {x,z}=stack[0], y=ground(x,z);
    // Right vector is up cross normal. Reverse both axes on the opposite face.
    function face(a,h,w,d,offset,[u,v,U,V]) {
      const nx=Math.cos(a), nz=Math.sin(a);
      for (const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
        const side=(i-.5)*w;
        positions.push(x-info.x+nx*offset+nz*side,y+h+(j-.5)*d,z-info.z+nz*offset-nx*side);
        uv.push(i ? U : u,j ? V : v);
      }
    }
    let height=2.15;
    for (const s of stack) {
      const d=s.text ? .47 : .9, w=s.text ? Math.min(2.25,1.64+s.street.length*.017) : d;
      const cell=cells.get(s.street);
      face(s.angle,height+d/2,w,d,.065,s.text ? cell : front);
      face(s.angle+Math.PI,height+d/2,w,d,s.text ? .065 : -.045,s.text ? cell : back);
      height+=d+.05;
    }
    const top=height-.17;
    for (let i=0;i<4;i++) face(i*Math.PI/2,top/2,.085,top,.0425,steel);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const material=new THREE.MeshBasicMaterial({map,alphaTest:.42,toneMapped:false});
  const mesh=new THREE.Mesh(geo,material);
  mesh.name='MTL-51 signs'; group.add(mesh);
  return { dispose() { geo.dispose(); material.dispose(); map.dispose(); } };
}

export async function createSigns(size) {
  const key=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);
  const tiles=Map.groupBy((await readSigns()).filter(s=>!s.reason),s=>key(s.x,s.z));
  return (group,info,ground)=>{
    const panels=tiles.get(key(info.x,info.z));
    if (panels) return drawSigns(group,info,ground,panels);
  };
}
