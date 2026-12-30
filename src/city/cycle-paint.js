// One repeating atlas, drawn in-house. Left edge faces traffic on paired
// tracks. Space between columns keeps distant mipmaps from sharing paint.
import * as THREE from 'three';

export const paint = { shared:0, lane:1, protected:2, rev:3, crossing:4, path:5, multi:6, buffer:7 };

export function cycleMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  const white = '#f7f5ef', asphalt = '#787aa1', green = '#409e95';
  function stripe(x, width, color = white) {
    c.fillStyle = color;
    c.fillRect(x,0,width,1024);
  }
  function line(...points) {
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.stroke();
  }
  // Wheels, triangular frame, saddle and swept handlebar.
  function bicycle(x,y) {
    c.save();
    c.translate(x,y);
    c.scale(.87,1.25);
    c.strokeStyle = white;
    c.lineWidth = 4;
    c.lineCap = c.lineJoin = 'round';
    for (const u of [-23,23]) {
      c.beginPath(); c.arc(u,0,14,0,Math.PI*2); c.stroke();
    }
    line([-23,0],[-11,-21],[0,0],[-23,0]);
    line([0,0],[15,-21],[-11,-21],[-14,-27]);
    line([-20,-27],[-9,-27]);
    line([23,0],[13,-30],[21,-30]);
    c.restore();
  }

  for (const [kind,i] of Object.entries(paint)) {
    c.setTransform(1,0,0,1,i*128+16,0);
    if (kind === 'crossing') {
      stripe(0,96,green);
      c.fillStyle = white;
      for (let y=0; y<1024; y+=48) for (const x of [0,83]) c.fillRect(x,y,13,21);
      continue;
    }
    const path = kind === 'path' || kind === 'multi';
    if (kind !== 'shared') {
      if (kind !== 'lane') stripe(0,96,asphalt);
      stripe(0,6);
      stripe(92,4);
    }
    if (kind === 'rev' || kind === 'buffer') {
      stripe(6,16,kind === 'rev' ? green : '#575779');
      stripe(22,4);
      c.strokeStyle = white; c.lineWidth = 4;
      for (let y=0; y<1024; y+=64) line([6,y+24],[22,y+8]);
    }
    if (kind === 'path') {
      c.fillStyle = '#f3c372';
      for (let y=0; y<1024; y+=128) c.fillRect(46,y,4,68);
    }
    if (path) {
      c.translate(72,512); c.scale(.57,.85); bicycle(0,0);
      c.translate(-84,0); c.rotate(Math.PI); bicycle(0,0);
    } else {
      const mid = kind === 'rev' || kind === 'buffer' ? 59 : 48;
      bicycle(mid,512);
      c.strokeStyle = white; c.lineWidth = 6;
      if (kind !== 'shared') line([mid,402],[mid-14,433],[mid,464],[mid+14,433],[mid,402]);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map, flatShading:true, alphaTest:.45,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 });
}
