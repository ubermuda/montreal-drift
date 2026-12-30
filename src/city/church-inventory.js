import { churchSites } from './churches.js';

// Attach evidence to an existing model, building lead or unambiguous footprint.
// Preserve the canonical ID, claims, model preview and other component evidence.
export function mergeChurches({rows,notes}, labels, sites=churchSites) {
  const targets=new Map(), sources=new Map(), shared=new Set(), used=new Set();
  for (const site of sites) {
    if (site.fp && targets.has(site.fp)) shared.add(site.fp);
    if (site.fp) targets.set(site.fp,null);
    if (site.model) targets.set('model:'+site.model,null);
    if (site.lead) sources.set(site.lead,null);
    for (const pin of site.gps || []) sources.set('G'+pin,null);
  }
  for (const row of rows) {
    if (targets.has(row.id)) targets.set(row.id,row);
    if (row.category==='Footprints' || row.category==='Building leads' || row.slug) {
      for (const s of row.sources || []) {
        if (!/^[GHL][-0-9]/.test(s)) continue;
        const key=s.split(' ')[0];
        if (sources.has(key)) sources.set(key,row);
      }
    }
  }
  const drop=new Set();
  for (const s of sites) {
    const linked=[sources.get(s.lead), ...(s.gps || []).map(pin=>sources.get('G'+pin))]
      .filter(row=>row && !used.has(row));
    const fp=targets.get(s.fp);
    // Prefer a reviewed GPS/heritage link over centroid containment. The
    // two can disagree on adjoining parts of a single church complex.
    let row=targets.get('model:'+s.model) || linked.find(r=>r.slug) ||
      linked.find(r=>r.id.startsWith('fp:')) || linked[0] ||
      (!shared.has(s.fp) && fp && !fp.slug && fp);
    if (!row || used.has(row)) {
      let area='', best=Infinity;
      for (const [label,x,z] of labels) {
        const distance=Math.hypot(x-s.x,z-s.z);
        if (distance<best) { area=label; best=distance; }
      }
      row={id:s.key,name:s.names[0],x:s.x,z:s.z,area,address:s.address || '',query:'',owner:'',slug:'',
        status:'Research',presence:'Unknown',fidelity:'Unknown',sources:[],contributors:[],components:[]};
      rows.push(row);
    }
    used.add(row);
    const aliases=new Set(row.aliases), evidence=new Set(row.sources);
    if (row.id!==s.key) aliases.add(s.key);
    for (const id of s.also || []) aliases.add('church:'+id.replace('/',':'));
    for (const other of linked) {
      if (row===other || other.owner || !other.id.startsWith('lead:') || other.status!=='Research') continue;
      drop.add(other);
      used.add(other);
      aliases.add(other.id);
      for (const source of other.sources) evidence.add(source);
    }
    row.aliases=[...aliases];
    const url='https://www.openstreetmap.org/'+s.id;
    evidence.add(url);
    for (const id of s.also || []) evidence.add('https://www.openstreetmap.org/'+id);
    evidence.add('© OpenStreetMap contributors (ODbL) · 2026-12-26 · docs/churches.md');
    if (s.source || s.active) evidence.add(s.source || s.active);
    row.sources=[...evidence];
    row.category='Churches';
    row.churchUse=s.use;
    row.churchNames=s.names;
    if (!row.slug && (row.name===row.address || row.name.startsWith('Building · '))) row.name=s.names[0];
    // The original footprint can carry a sample address on another street.
    // Keep it searchable without presenting it as the church entrance.
    const sample=row.address;
    if (!row.slug) row.address=s.address || 'Estimated location';
    if (row.x==null) { row.x=s.x; row.z=s.z; }
    row.churchTerms=[...s.names,sample,s.address,s.terms,s.converted,s.use].join(' ');
    const detail=s.converted || (s.active ? 'Services listed by the church' : s.former ? 'Current reuse unverified' :
      s.mapped ? 'Mapped as a place of worship. Current activity unverified.' : 'Current use unverified.');
    row.components=[...row.components,{id:'church-use', name:s.use+' · '+s.names[0], fidelity:'Unknown',
      confidence:s.converted || s.active || s.former ? 'Confirmed' : 'Unknown',contributors:[],
      evidence:[detail,'Estimated map location. No verified public entrance.',url,...[s.active || s.source].filter(Boolean)]}];
  }
  if (drop.size) {
    let i=0;
    for (const row of rows) if (!drop.has(row)) rows[i++]=row;
    rows.length=i;
  }
  notes.push(sites.length+' church sites from OpenStreetMap (26 December 2026). Mapped worship does not verify current services. Locations are estimates. See docs/churches.md.');
}
