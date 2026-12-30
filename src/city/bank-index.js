// GPS and the Compendium share a local lazy asset without loading all stores.
function sourceUrl(key) {
  const [type, id] = key.split(':');
  return type === 'mtl'
    ? 'https://donnees.montreal.ca/dataset/locaux-commerciaux#' + encodeURIComponent(id)
    : 'https://www.openstreetmap.org/' + type + '/' + id;
}

async function readBanks() {
  // Vite dev transforms JSON module imports to JS, which conflicts with
  // Chromium's JSON import attributes. Read the same asset as data everywhere.
  const url = new URL('./banks.json', import.meta.url);
  const response = url.protocol === 'file:' && globalThis.process?.getBuiltinModule
    ? new Response(await process.getBuiltinModule('node:fs/promises').readFile(url))
    : await fetch(url);
  if (!response.ok) throw Error('Bank inventory unavailable');
  const rows = await response.json();
  return rows.map(row => ({ ...row, sources: row.sources.map(sourceUrl) }));
}

let pending;
export function loadBanks() {
  return pending ??= readBanks().catch(() => {
    pending = undefined;
    return [];
  });
}
