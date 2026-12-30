// GPS worker only. No renderer, geometry or full business snapshot.
let pending;
async function readFuel() {
  const url = new URL('./fuel-search.bin',import.meta.url);
  const response = url.protocol === 'file:' && globalThis.process?.getBuiltinModule
    ? new Response(await process.getBuiltinModule('node:fs/promises').readFile(url))
    : await fetch(url);
  if (!response.ok) throw Error('Fuel search unavailable');
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
  if (data.version !== 1) throw Error('Unknown fuel index');
  return data.rows.map(([id,name,brand,address,area,x,z]) => ({id,name,brand,address,area,x,z,kind:'fuel'}));
}

export function loadFuelSearch() {
  return pending ??= readFuel().catch(() => {
    pending = undefined;
    return []; // The rest of GPS works and the next call can retry.
  });
}
