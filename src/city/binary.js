// Pages serves these binary data files without HTTP compression. Production
// builds include smaller copies. Local development uses the raw assets.
export async function cityBinary(url, packed = import.meta.env?.PROD) {
  if (packed && typeof DecompressionStream === 'function') {
    try {
      const response = await fetch(url + '.packed');
      if (response.ok && response.body) {
        const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
        return await new Response(stream).arrayBuffer();
      }
    } catch { /* Old deployment, interrupted stream or unsupported decoder. */ }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('City data unavailable: ' + response.status);
  return response.arrayBuffer();
}
