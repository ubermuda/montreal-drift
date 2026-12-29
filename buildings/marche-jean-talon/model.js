export default function model({ s, outline, C }) {
  s.prism(outline,0,4.3,C.wood);
  s.windows(outline,[[0.35,3.55]],{every:3.3,w:3,lit:0.76,skip:(x,z)=>x>12 && Math.abs(z)>4});
  for (const n of [-1,1]) {
    const x = n>0 ? 13.88 : 14.29;
    const mid = 28.2*n;
    s.box(-15,x+1.9,4.15,4.68,mid-24.1,mid+24.1,C.rust);
    s.gable(-15,x+1.9,mid-24.1,mid+24.1,4.68,6.4,'z',C.snow,C.trim);
    s.box(-3,3,6,7.25,mid-22,mid+22,C.wood);
    s.gable(-3.4,3.4,mid-22.5,mid+22.5,7.25,8,'z',C.snow,C.wood);
    for (let i=0;i<12;i++) {
      const z = mid-22+i*4;
      s.pane(x,0.3,z,1,0,3.64,3.6,i%5 ? C.warm : C.pane, i%5 ? 0.85 : 0);
      s.pane(3,6.25,z,1,0,3.4,0.76,C.gold,0.8);
      const colour = [0xab4858,0x4c877b,C.bronze][Math.floor(i/2)%3];
      s.box(x-0.1,x+1.65,3.39,4.15,z-1.98,z+1.98,colour);
      s.box(x-0.14,x+0.29,0,4.1,z-2.12,z-1.88,C.rust);
      s.box(x-0.12,x+0.38,0,0.84,z-1.72,z+1.72,C.wood);
    }
  }
  s.box(5.8,9,4,4.6,-3.78,3.78,C.rust);
}
