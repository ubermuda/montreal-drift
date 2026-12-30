import links from './cafe-links.json' with { type:'json' };

export function cafeBrand(row) {
  const text = [row.tenant,row.brand].join(' ');
  if (/\ba\s*(?:&|and|et|\+|\s)?\s*w\b/i.test(text)) return 'A&W';
  if (/\b(?:second|2nd)\s*cup\b/i.test(text)) return 'Second Cup';
  return '';
}

function campus(location) {
  const sources = ['https://secondcup.com/trouver-un-cafe/quebec/', ...location.sources];
  const address = '1205 Avenue du Docteur-Penfield';
  const note = 'Estimated from the municipal point for the same building. Interior counter and entrance unverified.';
  return {
    id:'store:secondcup:mcgill', name:'Second Cup', tenant:'Second Cup', brand:'Second Cup',
    x:location.x, z:location.z, area:location.area, address, category:'Storefronts',
    status:'Research', presence:'Unknown', fidelity:'Unknown', owner:'', slug:'', query:'',
    businessType:'Storefront or service',storeType:'cafe',sources,contributors:[],
    components:[{ id:'location',name:'McGill University café',fidelity:'Unknown',
      confidence:'Estimated',evidence:[...sources,note],contributors:[] }],
  };
}

// The first ID in each reviewed group owns the map point. Other addresses,
// brands, source URLs and old detail links survive the join. Never cluster by
// proximity alone: two different tenants can use the very same food-court pin.
export function cafeRows(stores) {
  const candidates = stores.filter(cafeBrand);
  const location = stores.find(r => r.id === 'store:food:122013');
  if (location && !candidates.some(r => /1205 .*penfield/i.test(r.address))) candidates.push(campus(location));
  const byId = new Map(candidates.map(row => [row.id,row]));
  const merged = new Map();
  for (const [id, aliases, address, url, area] of links) {
    const group = [id,...aliases].map(key => byId.get(key)).filter(Boolean);
    if (!group.length) continue;
    const [first,...others] = group;
    const sources = [...new Set(group.flatMap(r => r.sources))];
    if (url) sources.push(url);
    const addressRow = group.find(r => r.address);
    const row = { ...first, sources, aliases:others.map(r => r.id),area:area || first.area,
      provenance:{ ...first.provenance, addressSource:address ? url : addressRow?.provenance?.addressSource || '' },
      address:address || addressRow?.address || '',
      businessTerms:group.map(r => [r.tenant,r.address].join(' ')).join(' ') };
    if (others.length) {
      row.components = [...first.components, {id:'location-match',name:'Source reconciliation',fidelity:'Unknown',
        confidence:'Estimated',evidence:['Reviewed as one location. Alternate addresses can refer to a mall, corner or campus.',
          ...others.map(r => r.id + ' · ' + r.tenant + ' · ' + (r.address || r.area)), ...sources],contributors:[]}];
    }
    merged.set(first.id,row);
    for (const other of others) merged.set(other.id,null);
  }
  return candidates.flatMap(item => {
    const row = merged.has(item.id) ? merged.get(item.id) : item;
    if (!row) return [];
    const brand = cafeBrand(row);
    return [{ ...row,brand,tenant:brand,name:brand,businessTerms:[row.businessTerms,row.tenant].join(' ') }];
  });
}
