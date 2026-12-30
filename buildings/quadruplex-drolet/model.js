// Whitewashed masonry over a stone base. Local +z is left from the street.
export default function model({ s, outline, front, height, C }) {
  const black = 0x282337;
  s.prism(outline,0,2.13,C.stone,null);
  s.prism(outline,2.13,8.91,C.white,null);
  const roof = outline.map(([x,z]) => [x===front ? x-0.58 : x,z]);
  s.prism(roof,8.91,height,C.white);
  s.face([[front,8.91,-2.67],[front,8.91,3.25],[front-0.56,height,3.25],[front-0.56,height,-2.67]], [1,0.2,0],C.slate);
  for (const z of [-2.67,3.25]) {
    s.face([[front,8.91,z],[front-0.58,height,z],[front-0.58,8.91,z]],[0,0,z],C.slate);
  }
  s.box(5.31,5.58,height-0.09,height+0.05,-2.67,3.25,C.steel);
  s.box(5.89,6.12,8.75,8.94,-2.67,3.25,C.pale);
  for (let i=0; i<4; i++) {
    const y=0.48+i*0.46;
    s.pane(5.81,y,0.29,1,0,5.91,0.031,C.rubble);
    for (let z=-2.48+(i%2)*0.46; z<3.22; z+=0.93) s.pane(5.81,y-0.425,z,1,0,0.028,0.42,C.rubble);
  }
  for (let i=0; i<36; i++) s.pane(5.81,2.19+i*0.18,0.29,1,0,5.91,0.012,C.trim);

  function opening(z,y,h,door,lit) {
    const w = door ? 0.93 : 1.14;
    s.pane(front,y,z,1,0,w+0.13,h+0.06,C.trim);
    s.pane(front+0.03,y,z,1,0,w,h,black);
    const sill = door ? 0.49 : 0.09;
    s.pane(front+0.055,y+sill,z,1,0,w-0.16,h-sill-0.08,lit ? C.warm : C.slate,lit ? 0.65 : 0);
    s.pane(front+0.08,y+h-0.52,z,1,0,w,0.07,black);
    if (door) {
      s.disc(front+0.09,y+0.9,z-0.33,1,0,0.045,C.gold,0.45,6);
    } else {
      s.pane(front+0.08,y,z,1,0,0.045,h-0.52,black);
      s.box(front,6.17,y-0.1,y,z-0.66,z+0.66,C.pale);
    }
  }
  s.box(5.9,6.22,0,0.1,-1.67,-0.59,C.rubble);
  opening(-1.13,0.1,1.91,true,false);
  opening(-1.69,2.13,2.44,true,true);
  opening(-0.62,2.13,2.44,true,false);
  opening(-1.13,5.42,2.42,true,false);
  opening(1.69,2.66,1.91,false,true);
  opening(1.69,5.93,1.91,false,false);
  for (const z of [-1.13,1.69]) {
    s.box(5.33,5.98,8.95,11.09,z-0.74,z+0.74,C.pale,null);
    s.gable(5.33,6.17,z-0.9,z+0.9,11.09,11.58,'x',C.snow,C.trim);
    opening(z,z>0 ? 9.26 : 8.98,z>0 ? 1.65 : 1.95,z<0,true);
    for (let i=-2;i<=2;i++) s.box(6,6.16,10.95,11.08,z+0.22*i-0.06,z+0.22*i+0.06,C.white,null);
  }

  for (const y of [2.13,5.42,8.98]) {
    s.pane(-5.9,y,-2.02,-1,0,1.03,2.09,black);
    s.pane(-5.93,y+0.59,-2.02,-1,0,0.79,1.36,C.warm,0.53);
    s.pane(-5.89,y+0.42,1.38,-1,0,1.11,1.57,black);
    s.pane(-5.92,y+0.5,1.38,-1,0,0.95,1.41,C.slate);
    s.pane(-5.95,y+1.4,1.38,-1,0,0.95,0.06,black);
  }
}
