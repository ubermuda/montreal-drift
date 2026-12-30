// Keep facility identities separate from the many ordinary footprints on a campus.
// Reuse the existing CHUM model and redirect unassigned historical leads.
export function mergeHospitals(sites, leads, models, aliases, visible = []) {
  const added = [], rows = new Map();
  for (const site of sites) {
    const lead = 'lead:'+site.lead;
    const model = site.lead && [...models.values()].find(m=>m.aliases?.includes(lead));
    const old = site.lead && leads.get(lead);
    const row = model || {
      id:site.id, name:site.name, x:site.x, z:site.z, address:site.address, area:old?.area || site.area,
      status:old?.owner ? 'Claimed' : 'Site', query:old?.query || '', owner:old?.owner || '', slug:'',
      presence:'Unknown', fidelity:'Unknown', sources:old?.sources || [], contributors:[], components:[],
    };
    if (!model) added.push(row);
    if (old) {
      leads.delete(lead);
      aliases.set(lead,row.id);
      row.aliases = [lead];
    }
    if (model) {
      aliases.set(site.id,row.id);
      (row.aliases ??= []).push(site.id);
    }
    rows.set(site.id,row);
    row.category = 'Hospitals';
    row.sources = [...new Set([...row.sources,...site.sources])];
    const label = site.kind + ' · ' + [site.name,...site.aliases].join(' / ');
    row.components = [...row.components,
      {id:'identity',name:label,fidelity:'Verified',confidence:'Confirmed',evidence:site.sources,contributors:[]},
      {id:'location',name:site.sharedLocation ? 'Shared Glen campus point' : 'Site point',
        fidelity:'Unknown',confidence:'Estimated',evidence:site.sources,contributors:[]},
    ];
    for (const {id,label,source} of site.access) {
      const shown = visible.includes(id);
      row.components.push({id,name:label+(shown ? ' · visible entrance, estimated placement' : ' · address only'),
        fidelity:shown ? 'Hand-modelled' : 'Unknown', confidence:shown ? 'Estimated' : 'Confirmed',
        evidence:shown ? [source,'src/city/hospital-entrances.js'] : [source], contributors:[]});
    }
  }
  for (const site of sites) {
    if (!site.campusId) continue;
    const a = rows.get(site.id), b = rows.get(site.campusId);
    for (const [row,other] of [[a,b],[b,a]]) (row.relatedSites ??= []).push({id:other.id,name:other.name});
  }
  return added;
}
