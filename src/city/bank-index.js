// GPS and the Compendium share a local lazy chunk without loading all stores.
function sourceUrl(key) {
  const [type, id] = key.split(':');
  return type === 'mtl'
    ? 'https://donnees.montreal.ca/dataset/locaux-commerciaux#' + encodeURIComponent(id)
    : 'https://www.openstreetmap.org/' + type + '/' + id;
}

export async function loadBanks() {
  try {
    const { default: rows } = await import('./banks.json', { with: { type: 'json' } });
    return rows.map(row => ({ ...row, sources: row.sources.map(sourceUrl) }));
  } catch {
    return [];
  }
}
