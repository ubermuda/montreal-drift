export default function model({ s, outlines, C }) {
  for (const ring of outlines) {
    s.prism(ring,0,9.5,C.slate);
    s.windows(ring,[[0.6,4.9]],{every:5,w:4.4,lit:0.65});
  }
  // Stepped sunshades around the former French pavilion.
  const x = 44, z = -30;
  s.lathe(x,z,[[31,9.5],[33,38],[30,40],[0,40]],32,[C.dark,C.trim,C.snow]);
  for (let k=0;k<6;k++) {
    const y = 10+k*4.8, r = 31.6+k*0.34;
    s.lathe(x,z,[[r,y],[r+2.3,y+1.5],[r+2.3,y+2],[r,y+2.3]],32,[C.tin,C.white,C.snow]);
    s.lathe(x,z,[[r,y+2.45],[r,y+3.3]],32,k%2 ? C.cool : C.gold,{glow:0.85});
  }
  for (let i=0;i<24;i++) {
    const a = Math.PI*i/12;
    const p = (r,y) => [x+r*Math.cos(a),y,z+r*Math.sin(a)];
    s.bar(p(33.6,10),p(35.7,38),0.27,C.trim);
  }
  s.lathe(x,z,[[17,40],[17,42.8],[0,42.8]],24,[C.steel,C.snow]);
  // The second pavilion is a square rotated to follow the Expo axis.
  const diamond = [[-78,31],[-46,0],[-15,31],[-46,63]];
  s.prism(diamond,9.5,26,C.steel);
  s.windows(diamond,[[11,3],[16,3],[21,3]],{every:4,w:3.5,lit:0.73});
  for (const y of [10,15,20,25]) {
    s.prism([[-80,31],[-46,-2],[-13,31],[-46,65]],y,y+0.8,C.trim);
  }
  s.prism([[-61,31],[-46,16],[-31,31],[-46,46]],26,31,C.dark);
}
