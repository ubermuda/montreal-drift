// A shallow shell pulled down at the four tips of the old velodrome.
export default function model({ s, outline, C }) {
  s.prism(outline,0,5,C.steel,null);
  s.windows(outline,[[0.5,3.9]],{every:3.5,w:3.1,lit:0.58});
  // Projecting entrance visor over the curved glass wall.
  for (let i=4;i<=7;i++) {
    const [x,z] = outline[i];
    const [u,v] = outline[i+1];
    s.face([[x,5,z],[u,5,v],[u+3.4,4.6,v],[x+3.4,4.6,z]],[0,1,0],C.snow);
    s.bar([x+3.4,4.6,z],[u+3.4,4.6,v],0.2,C.trim);
    s.bar([x,7,z],[x+3.4,4.6,z],0.11,C.steel);
  }
  const shell = ([x,z],r) => {
    const drop = Math.min(1,Math.hypot(x,z)/90);
    return [x*r, 22-(7+9*drop**6)*r*r,z*r];
  };
  outline.forEach((p,i) => {
    const q = outline[(i+1)%outline.length];
    const [x,z] = p;
    s.face([[x,5,z],[q[0],5,q[1]],shell(q,1),shell(p,1)],[x,0,z],C.white);
    for (const [a,b] of [[1,0.82],[0.82,0.57],[0.57,0.33]]) {
      const glass = a<1 && i%4!==0;
      s.face([shell(p,a),shell(q,a),shell(q,b),shell(p,b)],[0,1,0],
        glass ? C.steel : C.snow, glass ? 0.24 : 0);
      if (i%4===0) s.bar(shell(p,a),shell(p,b),0.48,C.white);
    }
    s.face([shell(p,0.33),shell(q,0.33),[0,22,0]],[0,1,0],C.snow);
  });
}
