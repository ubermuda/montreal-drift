import { closest } from './route.js';

const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe')
  .replace(/[^a-z0-9]+/g,' ').trim();
const ignored = new Set(['nearest','closest','de','du','des','la','le','l','the','d','near','nearby','me','proche']);
const labels = {facility:'Hospital site',campus:'Campus',pavilion:'Pavilion','long-term care':'Long-term care'};
const generic = new Set(['hospital','hospitals','hopital','hopitaux']);
const words = text=>fold(text).split(' ').filter(w=>w && !ignored.has(w));

// Prefer a documented approach. CHUM entrance anchors are estimates based on
// the plaza and pavilion D frontages, and the municipal 1051 address.
const anchors = {
  'glen-decarie':[-2321,3092],
  'jgh-3755':[-4504,364],
  'chum-1000-saint-denis':[1049,-1158],
  'chum-1001-sanguinet':[1117,-1070],
  'chum-1051-sanguinet':[1107,-1086],
};

function approach({edges,names}, site, access) {
  const [x,z] = anchors[access?.id] || [site.x,site.z];
  const street = fold(access?.street || site.address.replace(/^\d+,?\s*/, ''));
  let best, fallback;
  for (const edge of edges) {
    const line = edge.line;
    if (edge.name < 0 || ['motorway','trunk','raceway'].includes(edge.kind)) continue;
    if (Math.abs(line[0]-x) > edge.length+500 || Math.abs(line[1]-z) > edge.length+500) continue;
    const p = closest(line,x,z);
    if (p.d > 500) continue;
    if (!fallback || p.d < fallback.d) fallback = p;
    if (fold(names[edge.name]) === street && (!best || p.d < best.d)) best = p;
  }
  return best ?? fallback;
}

// Worker only. Compute road projections once per result, never in a frame.
// Keep the normal route, preview and collision-checked teleport paths intact.
export function hospitalSearch(base, data, sites) {
  const candidates = [];
  for (const site of sites) {
    const parent = sites.find(s=>s.id===site.campusId);
    const names = [site.name,...site.aliases,parent?.name || ''].join(' ');
    const access = site.access[0] ?? (parent?.id === 'hospital:51235406' ? parent.access[0] :
      site.id === 'hospital:51233013' ? sites.find(s=>s.id==='hospital:51248250')?.access[0] : null);
    candidates.push({site, access, id:site.id, label:site.name, tokens:words(names+' '+site.address)});
    for (const a of site.access) candidates.push({site, access:a, id:site.id+':'+a.id,
      label:site.name.split(' – ')[0]+' · '+a.label, tokens:words(names+' '+a.label+' entrance entrée'+(a.id==='chum-1001-sanguinet'?' emergency':'')), entrance:true});
  }
  return (query,x,z) => {
    const text = fold(query);
    const terms = words(text);
    const hospital = terms.some(w=>generic.has(w));
    const keys = terms.filter(w=>!generic.has(w));
    if (!hospital && (text.length < 3 || !keys.length)) return base(query,x,z);
    const address = /^\d/.test(text);
    if (address && keys.length < 2) return base(query,x,z);
    const matches = [];
    for (const row of candidates) {
      if (address && (!row.entrance || !row.tokens.includes(keys[0]))) continue;
      if (row.entrance && !keys.length) continue;
      if (!keys.length && (row.site.campusId || row.site.kind==='long-term care')) continue;
      if (!keys.every(w=>row.tokens.some(t=>t.startsWith(w)))) continue;
      const {site,id,label} = row;
      const away = Math.hypot(site.x-x,site.z-z);
      const rank = row.entrance ? 2 : [site.name,...site.aliases].some(n=>fold(n)===text) ? 0 : 1;
      matches.push({row,rank,away,id,label});
    }
    if (!matches.length) return base(query,x,z);
    const results = [];
    for (const {row,id,label} of matches.sort((a,b)=>a.rank-b.rank || a.away-b.away)) {
      row.road ??= approach(data,row.site,row.access);
      if (!row.road) continue;
      const {x:px,z:pz} = row.road;
      results.push({id,label,note:(row.entrance ? 'Entrance' : labels[row.site.kind])+' · estimated approach',
        x:px,z:pz,street:-1,away:Math.hypot(px-x,pz-z)});
      if (results.length===6) break;
    }
    if (!results.length) return base(query,x,z);
    if (hospital) return results;
    const other = base(query,x,z).filter(r=>!results.some(h=>fold(h.label.split(' – ')[0])===fold(r.label)));
    // Preserve normal streets and neighbourhoods for ambiguous names like Verdun.
    const specific = (address && other[0]?.note !== 'Address') || matches[0].rank===0 || /^(chum|cusm|muhc|urgence|emergency|glen|neuro|chu)\b/.test(text);
    return (specific ? [...results,...other] : [...other.slice(0,3),...results,...other.slice(3)]).slice(0,6);
  };
}

export async function withHospitals(base,data) {
  try {
    const { loadHospitals } = await import('./hospitals.js');
    return hospitalSearch(base,data,await loadHospitals());
  }
  catch { return base; }
}
