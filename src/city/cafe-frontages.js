// MTL-71. Ground-floor walls reviewed against the December 2026 inventory.
// Positions are on tile walls, in map metres. Sign width and door offset are
// estimates. Branch listings and street evidence are linked in docs/cafe-frontages.md.
function face(node, file, x, z, turn, width, door, finish, style) {
  const id = 'store:osm:node:' + node;
  return { id, file, x, z, turn, width, door, finish, style, top:4.02,
    name:style === 'grill' ? 'Ah et Woups' : 'Seconde Dose' };
}

export const CAFE_FRONTAGES = [
  face(1564517503, '-4_10.tile', -914.600, -2542.783, -2.121413, 10.4, 1.6, 'brick', 'grill'),
  face(1573441884, '-2_6.tile', -361.547, -1561.146, 1.010029, 8.4, -.85, 'metal', 'grill'),
  face(3744335923, '3_5.tile', 814.110, -1319.548, 2.593234, 6.4, 0, 'orange', 'grill'),
  face(425718548, '2_5.tile', 717.693, -1482.769, -2.173320, 8.4, -1.55, 'stone', 'roast'),
  face(4293457609, '-2_6.tile', -369.071, -1590.339, -2.073976, 7.5, 1.1, 'brick', 'roast'),
  face(2501227166, 'outer/-16_-3.tile', -3888.081, 623.172, .971852, 6.2, 0, 'wood', 'roast'),
];
export const CAFE_FRONTAGE_IDS = CAFE_FRONTAGES.map(({id}) => id);

const cream=0xffeed0, amber=0xffb754, orange=0xe55d26, ink=0x262039, snow=0xeeeaff;
const finishes = { brick:0x90463c, metal:0x332f40, orange:0xb44420, stone:0x99877b, wood:0x633630 };

// Flat original window displays. All coordinates are local to the existing
// shopfront basis, with no new textures, lights, collision walls or materials.
function display(w, x, span, grill, menu) {
  const s = Math.min(1,span/1.6);
  const rect = (a,b,y,t,d,c,g=.46) => w.panel(x+a*s,x+b*s,y,t,d,c,g);
  const poly = (points,d,c,g=.46) => w.shape(points.map(([u,y])=>[x+u*s,y]),d,c,g);
  rect(-.63,.63,.83,.92,.19,ink);
  rect(-.56,.56,.92,.96,.20,amber);
  if (menu) {
    rect(-.51,.51,1.22,2.42,.18,cream);
    rect(-.46,.46,1.27,2.37,.19,ink);
    for (let i=0;i<4;i++) {
      const y=1.47+i*.23;
      rect(-.35,.13-i*.04,y,y+.045,.20,cream);
      rect(.24,.35,y,y+.045,.20,amber);
    }
    return;
  }
  rect(-.016,.016,2.47,2.92,.17,ink);
  poly([[-.29,2.29],[.29,2.29],[.12,2.51],[-.12,2.51]],.19,grill ? orange : ink);
  rect(-.23,.23,2.24,2.29,.20,cream,1);
  if (grill) {
    // Bun, patty, cheese and lettuce.
    rect(-.47,.47,.96,1.11,.21,amber);
    rect(-.52,.52,1.11,1.26,.22,0x623334);
    poly([[-.49,1.32],[.04,1.12],[.49,1.32]],.23,0xffd655);
    rect(-.54,.54,1.32,1.4,.24,0x71a463);
    poly([[-.47,1.4],[.47,1.4],[.36,1.57],[.17,1.64],[-.17,1.64],[-.36,1.57]],.25,amber);
    for (const u of [-.22,-.03,.16]) rect(u,u+.07,1.5,1.54,.26,cream);
  } else {
    rect(.24,.52,1.13,1.48,.20,cream);
    rect(.27,.44,1.21,1.41,.21,ink);
    poly([[-.24,.96],[.22,.96],[.34,1.53],[-.36,1.53]],.22,cream);
    rect(-.36,.34,1.5,1.55,.23,0x583336);
    for (const u of [-.15,.07]) {
      poly([[u,1.62],[u+.05,1.62],[u+.14,1.81],[u+.08,1.81]],.24,cream,.8);
      poly([[u+.08,1.81],[u+.14,1.81],[u+.06,1.98],[u,1.98]],.24,cream,.8);
    }
  }
}

export function drawCafeFrontage(w, {style, name, door, finish}) {
  const h=w.half, grill=style==='grill', frame=finishes[finish];
  const glass=grill ? 0xffab66 : 0xe09b72;
  const band=grill ? (finish==='metal' ? ink : 0x972f1b) : (finish==='wood' ? 0x502635 : 0x222136);
  const trim=grill ? orange : finish==='wood' ? amber : 0x7cbbac;
  w.block(-h,h,0,3.96,.08,frame);
  w.door(door,1.36,glass,2);
  for (const [left,right] of [[-h+.18,door-.81],[door+.81,h-.18]]) {
    const count=Math.max(1,Math.round((right-left)/1.85)), span=(right-left)/count;
    w.window(left,right,.38,2.91,glass,count);
    for (let i=0;i<count;i++) display(w,left+(i+.5)*span,span,grill,count>1 && i===0);
    w.block(left,right,.29,.38,.24,ink);
    w.block(left,right,.38,.425,.25,snow,.16);
  }
  for (const edge of [-h+.075,h-.075]) {
    w.block(edge-.075,edge+.075,0,2.94,.2,frame);
    if (finish==='brick' || finish==='stone') {
      const step=finish==='brick' ? .18 : .42;
      for (let y=step;y<2.9;y+=step) w.panel(edge-.075,edge+.075,y,y+.018,.21,ink);
    }
  }
  w.block(-h,h,2.92,3.02,.32,trim);
  w.block(-h,h,3.02,3.94,.39,band);
  w.block(-h,h,3.94,4.02,.48,snow);
  w.sign(name,0,grill ? 3.52 : 3.43,2*h-.56,grill ? .35 : .46,.42,finish==='wood' ? amber : cream);
  if (grill) {
    for (const y of [3.05,3.875]) w.panel(-h+.09,h-.09,y,y+.032,.40,orange,.8);
  } else {
    const n=2*Math.round(h/.41);
    for (let i=0;i<n;i++) {
      const a=-h+2*h*i/n;
      w.panel(a,a+2*h/n,2.78,3,.34,i%2 ? trim : ink);
    }
  }
}
