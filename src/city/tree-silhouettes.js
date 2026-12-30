import { BufferGeometry, Float32BufferAttribute, Vector3, Color } from 'three';

// Art dimensions in map metres before the inventory scale. See docs/tree-silhouettes.md.
export const TREE_RADII = Object.freeze({
  maple:2.2, silverMaple:2.4, locust:2.25, ash:1.9, hackberry:2.1, oak:2.4,
  coffeetree:1.95, linden:1.8, ginkgo:1.65, elm:2.35, columnar:.95, poplar:1.2,
  crabapple:2.15, lilac:1.75, spruce:1.8, pine:1.95, birch:1.6, generic:2,
});
export const TREE_PROFILES = Object.freeze(Object.keys(TREE_RADII));
const up = new Vector3(0,1,0);
const at = (a,r,y) => new Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
const snow = [0xaaa2d6,0xc7bfe8,0xe1def6,0xf6f2ff].map(c=>new Color(c));
const needle = new Color(0x25475a), shade = new Color(0x192f47);

// One non-indexed prop per profile/variant. The caller instances it across tiles.
// snowy:false drops deciduous pads and leaves evergreen undersides closed for wrecks.
export function treeSilhouette(profile, variant = 0, { snowy = true } = {}) {
  if (!Object.hasOwn(TREE_RADII,profile)) profile = 'generic';
  const positions = [], colors = [];
  const bark = new Color(({ birch:0xa77d78, lilac:0x643946, pine:0x573646,
    oak:0x352637, hackberry:0x534356, silverMaple:0x574255 })[profile] ?? 0x412e46);
  const phase = variant ? .83 : .18;
  const turn = i => phase + i*2.4 + .15*Math.sin(i*5+phase);
  const vary = i => 1+.09*Math.sin(i*3.8+phase*4);
  let radius=0, height=0, hidden=false;
  function tri(a,b,c,paint) {
    for (const p of [a,b,c]) {
      radius=Math.max(radius,Math.hypot(p.x,p.z));
      height=Math.max(height,p.y);
      if (hidden) continue;
      positions.push(p.x,p.y,p.z);
      colors.push(paint.r,paint.g,paint.b);
    }
  }

  // Tapered limbs, cut perpendicular to the branch so forks read from all sides.
  function limb(a,b,r,t, sides=3) {
    const axis = b.clone().sub(a).normalize();
    const u = new Vector3().crossVectors(axis,Math.abs(axis.y)>.96 ? new Vector3(1,0,0) : up).normalize();
    const v = new Vector3().crossVectors(axis,u);
    const ring = Array.from({length:sides},(_,i)=>{
      const angle = i*2*Math.PI/sides;
      const dir = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
      return [a.clone().addScaledVector(dir,r), b.clone().addScaledVector(dir,t)];
    });
    ring.forEach(([p,q],i)=>{
      const [s,w] = ring[(i+1)%sides];
      tri(p,s,w,bark); tri(p,w,q,bark);
    });
    return b;
  }

  // Broken edge, shadow skirt and a sloping cap. Blue-white facets alone
  // receive the existing snowCover/foliage tint. Needles stay beneath the cap.
  function pad(p,r,h,a, evergreen=false, n=5) {
    hidden = !snowy && !evergreen;
    const tip = p.clone().add(at(a+.8,.19*r,h));
    const base = p.clone().add(at(a,.06*r,-.57*h));
    const shoulder = profile==='spruce' ? .24 : profile==='ginkgo' || profile==='poplar' ? .53 : .73;
    const edge = [], rim = [];
    for (let i=0;i<n;i++) {
      const t = a + i*2*Math.PI/n;
      const w = r*(1+.12*Math.sin(5*t+phase+i));
      edge.push(p.clone().add(at(t,w,h*(.12*Math.sin(t*3)-.14))));
      rim.push(p.clone().add(at(t,w*.79,h*(shoulder+.13*Math.cos(t*2)))));
    }
    for (let i=0;i<n;i++) {
      const j=(i+1)%n;
      tri(base,edge[i],edge[j],evergreen ? shade : snow[0]);
      tri(edge[i],rim[i],edge[j],evergreen ? needle : snow[1]);
      tri(edge[j],rim[i],rim[j],evergreen && !snowy ? needle : snow[2]);
      tri(rim[i],tip,rim[j],evergreen && !snowy ? needle : snow[3]);
    }
    hidden=false;
  }

  const trunk = y => new Vector3(0,y,0);
  const root = limb(trunk(0),trunk(1),.18,.16,6);
  function leader(y) { limb(root,trunk(y),.16,.055,6); }
  // Each radial arm starts on the trunk and forks at the elbow. The outer
  // twig can rise, arch back or droop independently of the snow pad.
  function arm(a,start,knee,end,r,h,twig=.48,thick=.092) {
    const elbow = limb(trunk(start),at(a,knee[0],knee[1]),thick,thick*.72,4);
    const tip = limb(elbow,at(a+.14,end[0],end[1]),thick*.73,.032);
    const bud = limb(elbow,at(a-.43,end[0]*.82,end[1]+twig),thick*.53,.018);
    pad(tip,r,h,a);
    return bud;
  }
  const repeat = (n,fn) => {
    for (let i=0;i<n;i++) fn(turn(i),i,vary(i));
  };
  switch (profile) {
    case 'silverMaple':
      leader(4.7);
      repeat(6,(a,i,k)=>{
        const y = i%2 ? 3.83 : 4.77;
        const fork = arm(a,1.7+i*.19,[.82*k,3.3],[1.57*k,y],1.04,.84,.89,.125);
        limb(fork,at(a-.57,1.92*k,y+.56),.037,.014);
        if (i%2) pad(fork,.64,.54,a);
      });
      pad(trunk(4.8),1.31,1.2,phase);
      break;
    case 'maple':
      leader(5);
      repeat(5,(a,i,k)=>arm(a,2.12+i*.24,[.86,3.4*k],[1.3*k,4.18*k],1.27,1.08,.78,.11));
      pad(trunk(4.96),1.38,1.15,phase);
      break;
    case 'locust':
      leader(4.88);
      repeat(7,(a,i,k)=>{
        const y = 3.35+i*.36;
        const bud = arm(a,2.4+i*.32,[.68*k,y-.4],[(1.52-i*.095)*k,y],.83,.48,.61,.076);
        if (i%2===0) pad(bud,.49,.37,a+.8);
      });
      break;
    case 'ash':
      leader(5.48);
      for (let i=0;i<3;i++) {
        const y=2.25+i*.85;
        for (const side of [0,Math.PI]) {
          arm(phase+i*1.57+side,y,[.83,y+.35],[(1.33-i*.24)*vary(i+side),y+1.45],.76,.79,.39);
        }
      }
      pad(trunk(5.35),.81,.87,phase);
      break;
    case 'hackberry':
      leader(4.8);
      repeat(6,(a,i,k)=>{
        const y = 3.9+.83*Math.sin(i*2);
        const bud=arm(a,1.94+i*.38,[.77,y-.65],[1.36*k,y],.92,.89,.58);
        limb(bud,at(a-.65,1.68,y+.27),.034,.013);
      });
      pad(trunk(4.78),1.15,1.22,phase);
      break;
    case 'oak':
      leader(4.8);
      repeat(6,(a,i,k)=>{
        const y = 2.64+.38*i;
        const knuckle=limb(trunk(y-.84),at(a,.78*k,y),.137,.102,4);
        const joint=limb(knuckle,at(a-.25,1.51*k,y+.11),.11,.071,4);
        pad(limb(joint,at(a,1.72*k,y+.78),.077,.031),.97,.74,a);
        limb(joint,at(a-.46,2.02*k,y+.58),.052,.02);
      });
      pad(trunk(4.82),1.32,1.18,phase);
      break;
    case 'coffeetree':
      leader(4.05);
      repeat(4,(a,i,k)=>{
        const y=4.32+i*.37;
        const bud=arm(a,2.35+i*.36,[.63*k,y-1.05],[1.41*k,y],.78,.65,.68,.14);
        limb(bud,at(a-.76,1.59,y+.76),.061,.018);
      });
      break;
    case 'linden':
      leader(5.12);
      repeat(5,(a,i,k)=>arm(a,1.67+i*.42,[.67,2.7+i*.36],[.81*k,3.28+i*.28],1.13,1.22,.64));
      pad(trunk(4.86),1.29,1.35,phase, false,7);
      break;
    case 'ginkgo':
      leader(5.73);
      repeat(6,(a,i,k)=>{
        const y=1.92+i*.49, r=1.18-i*.115;
        arm(a,y,[r*.62,y+.56],[r*k,y+1.23],.62,.68,.51,.071);
      });
      pad(trunk(5.43),.49,.71,phase);
      break;
    case 'elm':
      leader(5.22);
      repeat(6,(a,i,k)=>{
        const y=5.18*k;
        const arch = limb(trunk(2.45+i*.24),at(a,.94,y-.43),.113,.067,4);
        const end = limb(arch,at(a+.1,1.74*k,y),.072,.041);
        limb(end,at(a,2.35*k,y-1.05),.046,.015);
        limb(arch,at(a-.52,1.55,y+.46),.05,.018);
        pad(end,.94,.74,a);
      });
      pad(trunk(5.22),1.36,.95,phase);
      break;
    case 'columnar':
      leader(5.65);
      repeat(5,(a,i,k)=>arm(a,1.44+i*.47,[.48,2.32+i*.48],[.53*k,3.46+i*.46],.49,1.26,.3,.079));
      break;
    case 'poplar':
      leader(5.8);
      repeat(7,(a,i,k)=>{
        const y=1.36+i*.45;
        arm(a,y,[.59*k,y+.78],[.67*k,y+1.32],.63,.88,.58,.068);
      });
      pad(trunk(5.32),.56,1,phase);
      break;
    case 'crabapple':
      leader(4.36);
      repeat(5,(a,i,k)=>{
        const bud = arm(a,1.16+i*.31,[.98*k,2.23+i*.27],[1.51*k,3.23+i*.31],1.05,.88,.73,.12);
        if (i%2) pad(bud,.61,.53,a);
        limb(bud,at(a-.66,1.48,3.77+i*.35),.045,.02);
      });
      pad(trunk(4.36),1.31,1.14,phase);
      break;
    case 'lilac':
      leader(4.7);
      repeat(4,(a,i,k)=>{
        const bud=arm(a,1.15+i*.19,[.68,2.74],[.92*k,3.59+i*.42],1.05,1.14,.65,.104);
        pad(bud,.48,.52,a);
      });
      break;
    case 'spruce':
      leader(5.72);
      for (let i=0;i<5;i++) {
        const y=1.2+i*1.01;
        pad(trunk(y),1.88-i*.315,1.55-i*.14,phase+i*1.9,true,8);
      }
      break;
    case 'pine':
      leader(5.15);
      repeat(6,(a,i,k)=>{
        const y=1.98+i*.56;
        const tip=limb(trunk(y),at(a,(1.08-i*.055)*k,y+.47),.092,.04,4);
        pad(tip,1.23,.76,a,true);
      });
      pad(trunk(5.06),1.22,1.02,phase,true,7);
      break;
    case 'birch':
      leader(4.82);
      repeat(3,(a,i,k)=>{
        const stem=limb(trunk(1.24),at(a,.88*k,4.6+i*.44),.105,.041,4);
        pad(stem,.84,1.05,a);
        const joint=stem.clone().lerp(trunk(1.24),.4);
        const tip=limb(joint,at(a+.52,1.24,3.76+i*.36),.065,.028);
        limb(tip,at(a+.72,1.45,3.1+i*.32),.031,.013);
        pad(tip,.51,.55,a);
      });
      break;
    default:
      leader(4.75);
      repeat(4,(a,i,k)=>arm(a,2.24+i*.29,[.7,3.24],[1.08*k,4.06*k],1.04,.96));
      pad(trunk(4.75),1.28,1.34,phase);
  }

  // Fit the intact crown only. Keep the root and 0.45 m snap plane fixed.
  // Dropping snow never changes the scale of the remaining branches.
  const widthScale=TREE_RADII[profile]/radius;
  for (let i=0;i<positions.length;i+=3) {
    if (positions[i+1]<=1 && Math.hypot(positions[i],positions[i+2])<=.181) continue;
    positions[i]*=widthScale;
    if (positions[i+1]>1) positions[i+1]=1+(positions[i+1]-1)*5/(height-1);
    positions[i+2]*=widthScale;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.setAttribute('glow',new Float32BufferAttribute(new Float32Array(positions.length/3),1));
  return geo;
}
