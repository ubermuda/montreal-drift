// Local axes in metres from Sainte-Catherine, positive along Panet towards
// René-Lévesque. The second axis points towards Parc de l'Espoir.
const angle = Math.atan2(.55237,.8336);
export const c = Math.cos(angle), s = Math.sin(angle);
export const position = (t,d) => [1285.5+c*t-s*d,-2075.9+s*t+c*d];
export const along = (x,z) => (x-1285.5)*c+(z+2075.9)*s;
export const across = (x,z) => (z+2075.9)*c-(x-1285.5)*s;
export const nearPanet = (x,z,r=0) => Math.abs(along(x,z)-115)<151+r && Math.abs(across(x,z))<40+r;

// NRCan 2023 bare-earth profile, every 20 m. Anchor at the existing
// mid-block datum, preserving the measured relative grade.
const profile = [11.99,11.48,11.19,10.95,10.79,10.69,10.71,10.72,10.64,10.58,10.52,10.47,10.59];
const clamp = v => Math.max(0,Math.min(1,v));
// Estimated dimensions shared by the curb cuts, masonry and ironwork.
export const panetPortals = [
  {t:83.91,front:-8.85,rear:-22.15,width:3.2,height:3.5},
  {t:50.77,front:-8.93,rear:-22.25,width:3.2,height:3.5},
];
const apronCuts = panetPortals.flatMap(({t,width})=>{
  const half=width/2+.2;
  return [t-half-1,t-half,t+half,t+half+1];
});
const cuts = [-36,-18,0,9,12,20,40,60,66,71,75.8,76.14,77.25,77.51,80,89.75,90.02,91.23,91.47,97,100,102,104,114,116,120,140,155,157,163,165,180,200,217,220,240,258,266,...apronCuts];
const sides = [-40,-35,-26,-22,-14,-10,-9,-8.39,-7.15,-8,-7,-4,-3.55,0,3.55,4,8,14,26,40];
export const panetCuts = [
  ...cuts.map(t=>p=>along(p.x,p.z)-t),
  ...sides.map(d=>p=>across(p.x,p.z)-d),
];

export function panetGround(base) {
  const datum = base(...position(120,0))-profile[6];
  function height(x,z) {
    const y=base(x,z);
    if (x<1220 || x>1540 || z< -2135 || z> -1890 || !nearPanet(x,z)) return y;
    const t=along(x,z), d=across(x,z), w=Math.abs(d);
    const u=Math.max(0,Math.min(12,t/20)), i=Math.min(11,Math.floor(u));
    const road=datum+profile[i]+(u-i)*(profile[i+1]-profile[i]);
    const street=clamp((t-9)/3)*clamp((220-t)/3);
    const opening=d>0 ? Math.min(clamp((Math.abs(t-109)-5)/2),clamp((Math.abs(t-160)-3)/2)) : 1;
    // Aprons taper back to sidewalk level before the two recessed gates.
    let cut=0;
    if (d< -3.55 && d> -7) for (const p of panetPortals) {
      cut=Math.max(cut,clamp(p.width/2+1.2-Math.abs(t-p.t))*clamp((7-w)/3));
    }
    const kerb=clamp((w-3.55)/.45)*.135*opening*(1-cut);
    const crown=.045*clamp(1-w/3.55);
    const blend=clamp((40-w)/26)*clamp((t+36)/36)*clamp((266-t)/26);
    // Basement entries beside the two rising flights. Keep the driving
    // strip and the central parking passage at the continuous street grade.
    const well=clamp((d+11)*2)*clamp((-d-7.15)/1.27)*
      clamp((.86-Math.min(Math.abs(t-76.7),Math.abs(t-90.61)))/.25);
    const streetY=y+(road+street*(kerb+crown)*clamp((14-w)/6)-y)*blend;
    if (d>=-8 || t<66 || t>102) return streetY-.68*well;
    // HRDEM rises ~16 cm from the rear threshold to the tree line.
    const court=datum+10.74+.16*clamp((w-22)/13);
    const weight=clamp((w-8)/14)*clamp((40-w)/5)*clamp((t-66)/5)*clamp((102-t)/5);
    return streetY+(court-streetY)*weight-.68*well;
  }
  height.spacing=base.spacing;
  height.panet=true;
  return height;
}
