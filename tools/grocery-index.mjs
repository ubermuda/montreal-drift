// Run after refreshing store-inventory.bin. See docs/groceries.md.
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { loadStores } from '../src/city/store-inventory.js';

const stores = await loadStores();
const rows = stores.filter(r => r.groceryKind).map(r =>
  [r.id,r.tenant,r.groceryBrand,r.groceryKind,r.address,r.area,r.x,r.z]);
const bytes = gzipSync(JSON.stringify({ version:1, rows }),{ level:9 });
writeFileSync(new URL('../src/city/groceries.bin',import.meta.url),bytes);
console.log(rows.length,'locations,',bytes.length,'bytes');
for (const field of [3,2]) {
  const counts = new Map();
  for (const row of rows) counts.set(row[field],(counts.get(row[field]) || 0)+1);
  console.table(Object.fromEntries(counts));
}
