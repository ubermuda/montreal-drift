// The GPS worker loads only the small, packaged chain directory.
import cafes from './cafe-index.json' with { type:'json' };

export async function loadCafes() {
  return cafes.map(row => ({ ...row }));
}
