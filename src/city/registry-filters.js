export const statuses = {
  'Ready': ['#ffba73', 'A starter query is available. Confirm the footprint, address and access routes before claiming.'],
  'Research': ['#bda2ff', 'Unverified lead. Check current maps and photos for renamed, shared or demolished sites before claiming.'],
  'Site': ['#73c8ef', 'Check the site boundaries and discuss the scope first. An outdoor feature may need scenery or game code.'],
  'Claimed': ['#ffc5d9', 'Someone has claimed this work. Check the issue before starting another model.'],
  'In game': ['#71dfb5', 'Available in the driving map.'],
  'Preview only': ['#bcb9d1', 'Available in the gallery outside the playable map.'],
};

export const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe')
  .replace(/[^a-z0-9]+/g,' ').trim();

export function prepare(rows) {
  const byId = new Map(), areas = new Set(), categories = new Map(), previews = new Set();
  const buckets = new Map(Object.keys(statuses).map(status => [status,[]]));
  const models = { game:0, preview:0 };
  for (const row of rows) {
    if (byId.has(row.id)) continue;
    byId.set(row.id,row);
    if (row.slug) {
      if (previews.has(row.slug)) continue;
      previews.add(row.slug);
      if (row.status === 'In game') models.game++;
      if (row.status === 'Preview only') models.preview++;
    }
    if (row.area) areas.add(row.area);
    const category = categories.get(row.category) ?? { total:0, game:0, ready:0 };
    category.total++;
    if (row.status === 'Ready') category.ready++;
    if (row.status === 'In game') category.game++;
    categories.set(row.category,category);
    buckets.get(row.status).push(row);
  }
  // Preserve the source ordering within each status. Keep a single search
  // string per record, never a second copy of the full inventory on the page.
  const counts = Object.fromEntries([...buckets].map(([status,list]) => [status,list.length]));
  const entries = [...buckets.values()].flat();
  const index = entries.map(row => fold([row.name,row.address,row.area,row.owner,row.query,row.id,row.category].join(' ')));
  const summary = { counts, categories, models, areas:[...areas].sort(new Intl.Collator('fr').compare) };
  return { entries, index, byId, summary };
}

export function results({entries,index}, {q='',area,category,status}) {
  const words = fold(q).split(' ').filter(Boolean);
  if (!words.length && !area && !category && !status) return entries;
  return entries.filter((row,i) => (!status || row.status === status) && (!category || row.category === category)
    && (!area || row.area === area) && words.every(word => index[i].includes(word)));
}

export function starter(query) {
  return "npm run new -- '" + query.replaceAll("'", "'\\''") + "' --dry";
}
