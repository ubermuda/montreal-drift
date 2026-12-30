import { cream, snow } from './shopfront.js';
import { circle } from './toy.js';

const steel = 0x302839, gold = 0xffc25a, green = 0x69ad61, apple = 0xe34c46;
// Cladding, fascia, trim and window light. Original lettering only.
const finishes = {
  rouge:  [0x554452, 0xc72c44, 0xe9cbb2, 0xffc28e],
  pantry: [0x985d44, 0x243e39, 0xec9f4c, 0xffce83],
  basket: [0x623141, 0x812745, 0xff802c, 0xffab78],
  night:  [0x254568, 0x214878, 0xf84a35, 0x8cd4df],
  corner: [0x5c4143, 0x1b635c, 0xfda62d, 0xffc57d],
};

function shelves(w, x, width, small) {
  const colours = [green,apple,gold,0xb475ab];
  const count = Math.min(6, Math.floor(width/0.32));
  if (count < 2) return;
  const step = (width-0.2)/count;
  for (let row=0; row<2; row++) {
    const y = 0.84+row*0.56;
    w.panel(x-width/2+0.07,x+width/2-0.07,y-0.1,y,0.21,steel);
    for (let i=0; i<count; i++) {
      const u=x+(i+0.5-count/2)*step;
      const colour = colours[(row+Math.floor(i/2))%4];
      if (small) {
        const r = step*0.32;
        w.panel(u-r,u+r,y,y+0.31,0.19,colour,0.44);
        w.panel(u-r,u+r,y+0.16,y+0.22,0.2,cream,0.6);
        w.panel(u-r/2,u+r/2,y+0.31,y+0.4,0.19,steel);
      } else {
        w.shape(circle(u,y+0.18,Math.min(0.17,step*0.46),8),0.18,colour,0.55);
        w.panel(u-0.04,u+0.08,y+0.33,y+0.39,0.19,green,0.46);
      }
    }
  }
}

export function drawGrocery(w, { style, name, lintel = 4.02 }) {
  const [wall,board,trim,glass] = finishes[style];
  const h = w.half, narrow = h < 1.1, small = lintel < 5;
  const jamb = small ? 0.56 : 1.18;
  w.block(-h,h,0,lintel-0.1,0.085,wall);
  w.door(0,2*jamb,glass,small ? 1 : 2);
  if (!small) {
    // Sensor and sight strips across the sliding doors.
    w.panel(-0.18,0.18,2.64,2.79,0.23,steel);
    w.panel(-1.12,1.12,1.72,1.8,0.2,trim,0.7);
  }
  for (const side of [-1,1]) {
    const span = h-jamb-0.32;
    const bays = Math.max(1,Math.round(span/2.15));
    const width = span/bays;
    for (let i=0; width>0.46 && i<bays; i++) {
      const x = side*(jamb+0.1+(i+0.5)*width);
      w.window(x-width/2,x+width/2,0.42,2.9,glass);
      shelves(w,x,width,small);
      w.block(x-width/2,x+width/2,0.31,0.42,0.24,steel);
      w.panel(x-width/2,x+width/2,2.18,2.24,0.18,steel);
    }
    const x = side*(h-0.085);
    w.block(x-0.06,x+0.06,0,2.94,0.21,trim);
  }
  w.block(-h,h,2.92,3,0.35,steel);
  w.block(-h,h,3,lintel-0.09,0.4,board);
  w.panel(-h,h,3,3.09,0.425,trim,0.7);
  if (style === 'pantry') {
    for (let x=-h+0.09; x<h-0.04; x+=0.21) w.panel(x-0.02,x+0.02,3.1,lintel-0.1,0.41,wall);
  } else if (style === 'basket' || style === 'night') {
    w.panel(-h,h,lintel-0.25,lintel-0.12,0.42,trim,0.76);
  } else if (style === 'corner') {
    const count = Math.ceil(h*4)*2;
    for (let i=0; i<count; i++) w.panel(-h+i*2*h/count,-h+(i+1)*2*h/count,2.73,2.98,0.37,i%2 ? board : trim,0.4);
  }
  if (narrow) {
    const [a,b] = name.split(' ');
    w.sign(a,0,3.66,2*h-0.14,0.15,0.44);
    w.sign(b,0,3.27,2*h-0.14,0.15,0.44);
  } else {
    w.sign(name,0,small ? 3.46 : 4.03,2*h-0.45,small ? 0.31 : 0.65,0.435);
  }
  w.block(-h,h,lintel-0.08,lintel,0.49,snow);
}
