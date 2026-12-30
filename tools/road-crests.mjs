// Compare the takeoff filter on the same straight approaches. This isolates
// the terrain grid from traffic, inputs, obstacles and elevated road decks.
import { readFileSync } from 'node:fs';
import { readTile } from '../src/city/format.js';
import { createCar, STEP } from '../src/physics.js';
import { contact, seatCar } from '../src/city/contact.js';
import { terrain } from '../src/city/elevation.js';

const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const classes = new Set(['residential','secondary','primary','tertiary','unclassified']);
const approaches = new Map();
for (const info of JSON.parse(readFileSync('public/city/map.json')).tiles) {
  if (info.file.startsWith('outer/')) continue;
  const buf = readFileSync('public/city/'+info.file);
  const tile = readTile(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
  for (const [name,kind,,points] of tile.streets) {
    if (!name || !classes.has(kind)) continue;
    for (let i=2; i<points.length; i+=2) {
      const [x,z,a,b] = points.slice(i-2,i+2);
      const length = Math.hypot(x-a,z-b);
      if (length<25 || Math.abs((x+a)/2-info.x)>125 || Math.abs((z+b)/2-info.z)>125) continue;
      for (const sign of [1,-1]) {
        const heading = Math.atan2(sign*(x-a),sign*(z-b));
        approaches.set([x,z,a,b,sign].join(','),{ x:sign>0?x:a, z:sign>0?z:b, heading, length });
      }
    }
  }
}

for (const speed of [60,90,120,150]) {
  let launches = 0;
  const distance = speed/3.6*STEP;
  for (const { x,z,heading,length } of approaches.values()) {
    const car = { ...createCar(),speed,x,z,heading,travel:heading,deck:0 };
    seatCar(car,ground);
    const old = {};
    for (let i=0; i<length/distance; i++) {
      Object.assign(old,car);
      car.x -= distance*Math.sin(heading);
      car.z -= distance*Math.cos(heading);
      contact(car,old,ground,STEP);
      if (car.airborne) { launches++; break; }
    }
  }
  console.log({ speed, approaches:approaches.size, launches });
}
