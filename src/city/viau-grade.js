// Block metres from Saint-Clément / de Rouen. u points to Ontario, v to Viau.
// The 50 m DEM supplies the longitudinal slopes. Local rises are estimates
// from the frontage survey in docs/viau-grounds.md.
const s = .421, c = Math.sqrt(1 - s*s);
export const position = (u,v) => [2486.93+c*u+s*v, -6488.46+s*u-c*v];
export const along = (x,z) => c*(x-2486.93)+s*(z+6488.46);
export const across = (x,z) => s*(x-2486.93)-c*(z+6488.46);
export const nearViau = (x,z,r=0) => Math.abs(along(x,z)-150)<150+r && Math.abs(across(x,z)-44)<44+r;
const clamp = t => Math.max(0,Math.min(1,t));
export const garage = 176;
const drop = 1.35;
const edges = [
  (u,v) => v-5.65, (u,v) => 81.6-v,
  (u,v) => u+.028*v-5.5, (u,v) => 296.5-.009*v-u,
];
// The cutouts in the raised sidewalk return to full height over 1.4 m.
// The cycle path and the two zebra crossings also meet the road flush.
export const entries = [
  [31,2.4,0], [94,4,0], [garage,3.5,0], [261.7,2.4,0],
  [26,2.5,1], [86,4,1], [267.5,2.85,1],
];
function rise(u,v) {
  const edge = Math.min(edges[0](u,v),edges[1](u,v),edges[2](u,v),edges[3](u,v));
  if (edge<=0) return 0;
  let fraction = clamp(edge/.42);
  if (v<9 || v>78) {
    for (const [at,w,north] of entries) {
      const side = north ? 81.6-v : v-5.65;
      fraction = Math.min(fraction,Math.max((Math.abs(u-at)-w)/1.4,(side-.5)/1.8));
    }
  }
  // Rounded, lowered corner returns.
  const corner = Math.min(u+.028*v-5.5,296.5-.009*v-u)+Math.min(v-5.65,81.6-v);
  return .125 * Math.max(0,Math.min(fraction,(corner-2.4)/3));
}

// The Bō garage is below the sidewalk. Retaining cheeks occupy the steep
// lateral triangles. Close the cut again inside the building's collision ring.
const garagePlanes = [
  (u,v) => (v-8.2)*drop/5.65, (u,v) => (16-v)*drop,
  (u,v) => (u-garage+3.05)*6, (u,v) => (garage+3.05-u)*6,
];
export function viauGround(base) {
  function height(x,z) {
    const h=base(x,z);
    if (x<2485 || x>2800 || z< -6570 || z> -6360 || !nearViau(x,z)) return h;
    const u=along(x,z), v=across(x,z);
    let cut=0;
    if (Math.abs(u-garage)<3.05 && v>8.2 && v<16)
      cut=Math.max(0,Math.min(drop,...garagePlanes.map(f=>f(u,v))));
    return h + rise(u,v) - cut;
  }
  return Object.assign(height,base,{viau:true});
}

// Split the render surface on the same planes as the tyre height function.
const plane = f => p => f(along(p.x,p.z),across(p.x,p.z));
export const viauCuts = [
  ...edges.flatMap(f=>[f,(u,v)=>f(u,v)-.42]),
  ...[6.15,7.95,8.2,11.1,16,76.1,79.3,81.1].map(at=>(u,v)=>v-at),
].map(plane);
const driveway = [
  ...garagePlanes.flatMap(f=>[f,(u,v)=>f(u,v)-drop]),
  ...garagePlanes.slice(0,2).flatMap(a=>garagePlanes.slice(2).map(b=>(u,v)=>a(u,v)-b(u,v))),
].map(plane);
const aprons = entries.map(([at,w,north]) => ({
  at, w, north,
  cuts: [-1,1].flatMap(sign=>{
    const ramp=u=>(sign*(u-at)-w)/1.4;
    return [ramp,u=>ramp(u)-1,(u,v)=>ramp(u)-edges[north](u,v)/.42,(u,v)=>ramp(u)-((north ? 81.6-v : v-5.65)-.5)/1.8];
  }).map(plane),
}));
const returns = [edges[0],edges[1]].flatMap(a=>[edges[2],edges[3]].flatMap(b=>
  [2.4,5.4].map(k=>plane((u,v)=>a(u,v)+b(u,v)-k)).concat(
    [a,b].map(edge=>plane((u,v)=>(a(u,v)+b(u,v)-2.4)/3-edge(u,v)/.42)))));

// The first pass has already split the kerb bands. Only split the specific
// aprons a face touches, never the extension of those lines across the tile.
export function viauDetails(poly) {
  let lo=Infinity,hi=-Infinity,v=0;
  for (const p of poly) {
    const u=along(p.x,p.z);
    lo=Math.min(lo,u); hi=Math.max(hi,u); v+=across(p.x,p.z);
  }
  v/=poly.length;
  if (v<5.65 || v>81.6 || hi<3 || lo>297) return [];
  if (v>8.2 && v<16 && hi>garage-3.05 && lo<garage+3.05) return driveway;
  const extra=(v<11.1 || v>76.1) && (hi>290 || lo<11) ? [...returns] : [];
  if (v<7.95 || v>79.3) {
    for (const {at,w,north,cuts} of aprons)
      if (north===Number(v>79.3) && hi>at-w-1.4 && lo<at+w+1.4) extra.push(...cuts);
  }
  return extra;
}
