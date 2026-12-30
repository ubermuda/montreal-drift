// Lazy, independent of the Compendium worker and its full business inventory.
let pending;
async function readGroceries() {
  const url = new URL('./groceries.bin',import.meta.url);
  const response = url.protocol === 'file:' && globalThis.process?.getBuiltinModule
    ? new Response(await process.getBuiltinModule('node:fs/promises').readFile(url))
    : await fetch(url);
  if (!response.ok) throw Error('Grocery index unavailable');
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  if (data.version !== 1) throw Error('Unknown grocery index');
  return data.rows.map(([id,name,brand,kind,address,area,x,z]) => ({id,name,brand,kind,address,area,x,z}));
}

export function loadGroceries() {
  return pending ??= readGroceries().catch(() => {
    pending = undefined; // Retry on the next search if the asset was missing.
    return [];
  });
}
