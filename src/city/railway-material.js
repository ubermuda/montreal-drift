import * as THREE from 'three';

// Original repeating artwork, estimated dimensions. Eight ties per 5.2 m.
// Mipmaps retire the stones and fasteners as the camera pulls back.
function atlas(snow) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  function rect(x,y,w,h,colour) {
    c.fillStyle = colour;
    c.fillRect(x,y,w,h);
  }
  rect(0,0,384,512,snow ? '#988ea9' : '#726571');
  const stones = snow ? ['#71677f','#d1cce0','#aaa3be'] : ['#544b5c','#958390','#85747e'];
  for (let j=0; j<64; j++) for (let i=0; i<48; i++) {
    const n = (i*137+j*83+i*j*59)%101;
    const x = i*8, y = j*8;
    c.fillStyle = snow && Math.abs(x-192)>136+n*.4 ? '#cbc7df' : stones[n%3];
    c.beginPath();
    c.moveTo(x,y+n%6); c.lineTo(x+8,y); c.lineTo(x+n%8,y+8);
    c.fill();
  }
  for (let y=20; y<512; y+=64) {
    rect(53,y+3,278,24,'#392f40');
    rect(53,y,278,22,snow ? '#766573' : '#644a49');
    rect(53,y,278,4,snow ? '#c2b6cc' : '#97756a');
    if (snow) for (const x of [53,308]) rect(x,y,23,20,'#bbb3cd');
    for (const x of [111,273]) {
      rect(x-19,y+2,38,18,'#3b3544');
      for (const d of [-15,15]) rect(x+d-2,y+8,5,6,'#bc9890');
    }
  }
  rect(384,0,128,512,'#272232');
  rect(414,0,68,512,'#755557');
  rect(425,0,46,512,'#c6c2cf');
  rect(425,0,9,512,'#f8f5eb');
  rect(464,0,7,512,'#888393');
  const map = new THREE.CanvasTexture(canvas);
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function railMaterial() {
  const winter = atlas(true), summer = atlas(false);
  const material = new THREE.MeshLambertMaterial({ map:winter, flatShading:true,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 });
  material.setSnow = snowy => { material.map = snowy ? winter : summer; };
  return material;
}
